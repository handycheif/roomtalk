import { useCallback, useEffect, useRef, useState } from 'react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * Manages local microphone/webcam/screen-share streams, peer-to-peer WebRTC
 * connections over Socket.IO signaling, and real-time voice activity detection.
 */
export function useWebRTC({ socket, roomId, currentUserId, roster }) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // userId -> MediaStream
  const [micActive, setMicActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [screenActive, setScreenActive] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  const localStreamRef = useRef(null);
  const screenTrackRef = useRef(null);
  const peersRef = useRef(new Map()); // targetUserId -> RTCPeerConnection
  const audioCtxRef = useRef(null);
  const meterTimerRef = useRef(null);
  const lastSpeakingRef = useRef(false);

  const stopMeter = useCallback(() => {
    if (meterTimerRef.current) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
    if (lastSpeakingRef.current && socket && roomId) {
      lastSpeakingRef.current = false;
      socket.emit('voice:speaking', { roomId, isSpeaking: false });
    }
  }, [socket, roomId]);

  const startMeter = useCallback(
    (stream) => {
      stopMeter();
      const audioTracks = stream.getAudioTracks();
      if (!audioTracks.length) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        const data = new Uint8Array(analyser.frequencyBinCount);
        meterTimerRef.current = setInterval(() => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          const normalized = Math.min(100, Math.round((avg / 90) * 100));
          setAudioLevel(normalized);
          const enabled = audioTracks.some((t) => t.enabled);
          const speaking = enabled && normalized > 14;
          if (speaking !== lastSpeakingRef.current && socket && roomId) {
            lastSpeakingRef.current = speaking;
            socket.emit('voice:speaking', { roomId, isSpeaking: speaking });
          }
        }, 120);
      } catch {
        // AudioContext unavailable in restricted browser context
      }
    },
    [socket, roomId, stopMeter]
  );

  const createPeerConnection = useCallback(
    (targetUserId) => {
      if (peersRef.current.has(targetUserId)) {
        return peersRef.current.get(targetUserId);
      }
      const pc = new RTCPeerConnection(ICE_SERVERS);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate && socket && roomId) {
          socket.emit('webrtc:ice-candidate', {
            roomId,
            targetUserId,
            candidate: e.candidate,
          });
        }
      };

      pc.ontrack = (e) => {
        const [stream] = e.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [targetUserId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
          if (pc.connectionState === 'closed' || pc.connectionState === 'failed') {
            peersRef.current.delete(targetUserId);
            setRemoteStreams((prev) => {
              const next = { ...prev };
              delete next[targetUserId];
              return next;
            });
          }
        }
      };

      peersRef.current.set(targetUserId, pc);
      return pc;
    },
    [socket, roomId]
  );

  const broadcastTracksToPeers = useCallback(
    async (stream) => {
      if (!socket || !roomId) return;
      const targets = (roster || []).filter((u) => u.id !== currentUserId);
      for (const peer of targets) {
        const pc = createPeerConnection(peer.id);
        const senders = pc.getSenders();
        for (const track of stream.getTracks()) {
          const existing = senders.find((s) => s.track && s.track.kind === track.kind);
          if (existing) {
            await existing.replaceTrack(track).catch(() => {});
          } else {
            pc.addTrack(track, stream);
          }
        }
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc:offer', {
            roomId,
            targetUserId: peer.id,
            sdp: pc.localDescription,
          });
        } catch {
          // ignore transient negotiation error
        }
      }
    },
    [socket, roomId, roster, currentUserId, createPeerConnection]
  );

  const ensureLocalStream = useCallback(
    async ({ audio = false, video = false }) => {
      setMediaError('');
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Your browser does not support camera/microphone access here.');
        }
        let stream = localStreamRef.current;
        if (!stream) {
          stream = new MediaStream();
          localStreamRef.current = stream;
        }
        const needAudio = audio && stream.getAudioTracks().length === 0;
        const needVideo = video && stream.getVideoTracks().length === 0;
        if (needAudio || needVideo) {
          const fetched = await navigator.mediaDevices.getUserMedia({
            audio: needAudio ? { echoCancellation: true, noiseSuppression: true } : false,
            video: needVideo ? { width: { ideal: 640 }, height: { ideal: 480 } } : false,
          });
          for (const t of fetched.getTracks()) {
            stream.addTrack(t);
          }
        }
        setLocalStream(new MediaStream(stream.getTracks()));
        return stream;
      } catch (err) {
        setMediaError(err.message || 'Could not access microphone or camera.');
        return null;
      }
    },
    []
  );

  const enableMic = useCallback(async () => {
    const stream = await ensureLocalStream({ audio: true });
    if (!stream) return false;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = true;
    });
    setMicActive(true);
    setMicMuted(false);
    startMeter(stream);
    await broadcastTracksToPeers(stream);
    return true;
  }, [ensureLocalStream, startMeter, broadcastTracksToPeers]);

  const disableMic = useCallback(() => {
    stopMeter();
    const stream = localStreamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      if (stream.getTracks().length === 0) {
        localStreamRef.current = null;
        setLocalStream(null);
      } else {
        setLocalStream(new MediaStream(stream.getTracks()));
      }
    }
    setMicActive(false);
    setMicMuted(false);
  }, [stopMeter]);

  const toggleMicMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    if (nextMuted && socket && roomId) {
      socket.emit('voice:speaking', { roomId, isSpeaking: false });
      lastSpeakingRef.current = false;
    }
  }, [micMuted, socket, roomId]);

  const toggleCam = useCallback(async () => {
    if (camActive) {
      const stream = localStreamRef.current;
      if (stream) {
        stream.getVideoTracks().forEach((t) => {
          t.stop();
          stream.removeTrack(t);
        });
        if (stream.getTracks().length === 0) {
          localStreamRef.current = null;
          setLocalStream(null);
        } else {
          setLocalStream(new MediaStream(stream.getTracks()));
        }
      }
      setCamActive(false);
      setScreenActive(false);
      socket?.emit('media:cam-status', { roomId, camOn: false, screenOn: false });
      return;
    }

    const stream = await ensureLocalStream({ video: true });
    if (!stream) {
      // Allow UI cam state to explain error cleanly without crashing
      return;
    }
    setCamActive(true);
    socket?.emit('media:cam-status', { roomId, camOn: true });
    await broadcastTracksToPeers(stream);
  }, [camActive, ensureLocalStream, socket, roomId, broadcastTracksToPeers]);

  const toggleScreenShare = useCallback(async () => {
    if (screenActive) {
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        if (localStreamRef.current) {
          localStreamRef.current.removeTrack(screenTrackRef.current);
          setLocalStream(
            localStreamRef.current.getTracks().length
              ? new MediaStream(localStreamRef.current.getTracks())
              : null
          );
        }
        screenTrackRef.current = null;
      }
      setScreenActive(false);
      socket?.emit('media:cam-status', { roomId, screenOn: false });
      return;
    }
    setMediaError('');
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const [track] = display.getVideoTracks();
      screenTrackRef.current = track;
      let stream = localStreamRef.current;
      if (!stream) {
        stream = new MediaStream();
        localStreamRef.current = stream;
      }
      stream.getVideoTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      stream.addTrack(track);
      track.onended = () => {
        setScreenActive(false);
        socket?.emit('media:cam-status', { roomId, screenOn: false });
      };
      setLocalStream(new MediaStream(stream.getTracks()));
      setScreenActive(true);
      setCamActive(true);
      socket?.emit('media:cam-status', { roomId, camOn: true, screenOn: true });
      await broadcastTracksToPeers(stream);
    } catch (err) {
      if (err.name !== 'NotAllowedError') {
        setMediaError(err.message || 'Screen share failed.');
      }
    }
  }, [screenActive, socket, roomId, broadcastTracksToPeers]);

  // Listen for WebRTC signaling
  useEffect(() => {
    if (!socket || !roomId) return;

    const onOffer = async ({ roomId: rId, fromUserId, sdp }) => {
      if (rId !== roomId) return;
      const pc = createPeerConnection(fromUserId);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', {
          roomId,
          targetUserId: fromUserId,
          sdp: pc.localDescription,
        });
      } catch {
        // ignore
      }
    };

    const onAnswer = async ({ roomId: rId, fromUserId, sdp }) => {
      if (rId !== roomId) return;
      const pc = peersRef.current.get(fromUserId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      } catch {
        // ignore
      }
    };

    const onIce = async ({ roomId: rId, fromUserId, candidate }) => {
      if (rId !== roomId || !candidate) return;
      const pc = peersRef.current.get(fromUserId);
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore
      }
    };

    const onPeerLeft = ({ roomId: rId, userId }) => {
      if (rId !== roomId) return;
      const pc = peersRef.current.get(userId);
      if (pc) {
        pc.close();
        peersRef.current.delete(userId);
      }
      setRemoteStreams((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
    };

    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIce);
    socket.on('webrtc:peer-left', onPeerLeft);

    return () => {
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIce);
      socket.off('webrtc:peer-left', onPeerLeft);
    };
  }, [socket, roomId, createPeerConnection]);

  // Cleanup when leaving room
  useEffect(() => {
    return () => {
      stopMeter();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      for (const pc of peersRef.current.values()) {
        pc.close();
      }
      peersRef.current.clear();
      setRemoteStreams({});
    };
  }, [roomId, stopMeter]);

  return {
    localStream,
    remoteStreams,
    micActive,
    micMuted,
    camActive,
    screenActive,
    mediaError,
    setMediaError,
    audioLevel,
    enableMic,
    disableMic,
    toggleMicMute,
    toggleCam,
    toggleScreenShare,
  };
}
