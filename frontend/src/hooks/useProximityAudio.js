import { useCallback, useEffect, useRef, useState } from "react";
import socket from "../services/socket";

const TURN_URL = import.meta.env.VITE_TURN_URL;
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  ...(TURN_URL
    ? [{
        urls: TURN_URL,
        username: import.meta.env.VITE_TURN_USERNAME,
        credential: import.meta.env.VITE_TURN_CREDENTIAL,
      }]
    : []),
];

/**
 * Manages proximity-based, peer-to-peer voice chat.
 * Positions are stored as percentages, then converted to canvas pixels so
 * the circular voice range stays proportional on desktop and mobile.
 */
export default function useProximityAudio({
  remoteUsers = [],
  position,
  range = 12,
  canvasRef,
}) {
  const [micOn, setMicOn] = useState(false);
  const [audioStatus, setAudioStatus] = useState("Enable audio to hear teammates");
  const [micError, setMicError] = useState("");
  const [nearbyCount, setNearbyCount] = useState(0);

  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const audioElementsRef = useRef(new Map());
  const micOnRef = useRef(micOn);
  const usersRef = useRef(remoteUsers);
  const positionRef = useRef(position);
  const rangeRef = useRef(range);
  const mountedRef = useRef(true);

  micOnRef.current = micOn;
  usersRef.current = remoteUsers;
  positionRef.current = position;
  rangeRef.current = range;

  const removeRemoteAudio = useCallback((peerId) => {
    const audio = audioElementsRef.current.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      audioElementsRef.current.delete(peerId);
    }
  }, []);

  const closePeer = useCallback((peerId) => {
    const record = peersRef.current.get(peerId);
    if (record) {
      record.pc.onicecandidate = null;
      record.pc.ontrack = null;
      record.pc.onconnectionstatechange = null;
      record.pc.close();
      peersRef.current.delete(peerId);
    }
    removeRemoteAudio(peerId);
  }, [removeRemoteAudio]);

  const createPeer = useCallback((peerId) => {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioTransceiver = pc.addTransceiver("audio", {
      direction: "sendrecv",
    });

    const record = {
      pc,
      sender: audioTransceiver.sender,
      pendingIce: [],
      offered: false,
    };
    peersRef.current.set(peerId, record);

    const localTrack = localStreamRef.current?.getAudioTracks?.()[0];
    if (localTrack) {
      audioTransceiver.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not attach microphone track:", error);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket.connected) {
        socket.emit("voice:ice", {
          to: peerId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const remoteStream =
        event.streams?.[0] || new MediaStream([event.track]);
      let audio = audioElementsRef.current.get(peerId);

      if (!audio) {
        audio = document.createElement("audio");
        audio.autoplay = true;
        audio.playsInline = true;
        audio.controls = false;
        audio.volume = 1;
        audio.setAttribute("aria-hidden", "true");
        audio.dataset.proxispeakPeer = peerId;
        audio.style.position = "fixed";
        audio.style.width = "1px";
        audio.style.height = "1px";
        audio.style.opacity = "0";
        audio.style.pointerEvents = "none";
        document.body.appendChild(audio);
        audioElementsRef.current.set(peerId, audio);
      }

      audio.srcObject = remoteStream;
      audio.play().then(() => {
        if (mountedRef.current) setAudioStatus("Voice connected");
      }).catch((error) => {
        console.info("Browser blocked automatic audio playback:", error);
        if (mountedRef.current) {
          setAudioStatus("Tap Enable audio to hear teammates");
        }
      });
    };

    pc.onconnectionstatechange = () => {
      if (!mountedRef.current) return;
      if (pc.connectionState === "connected") {
        setAudioStatus("Voice connected");
      } else if (pc.connectionState === "failed") {
        setAudioStatus("Voice failed — configure a TURN server for this network");
      } else if (pc.connectionState === "disconnected") {
        setAudioStatus("Reconnecting voice…");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!mountedRef.current) return;
      if (pc.iceConnectionState === "failed") {
        setAudioStatus("Network blocked direct voice — TURN server required");
      }
    };

    return record;
  }, []);

  const flushPendingIce = useCallback(async (record) => {
    if (!record.pc.remoteDescription) return;
    const queued = record.pendingIce.splice(0);
    for (const candidate of queued) {
      try {
        await record.pc.addIceCandidate(candidate);
      } catch (error) {
        console.warn("Could not add queued ICE candidate:", error);
      }
    }
  }, []);

  const syncNearbyPeers = useCallback(async () => {
    if (!socket.connected || !positionRef.current) return;

    const rect = canvasRef?.current?.getBoundingClientRect?.();
    const width = rect?.width || 1000;
    const height = rect?.height || 500;
    const radiusPx = Math.min(width, height) * (Number(rangeRef.current) / 100);
    const currentPosition = positionRef.current;
    const nearby = usersRef.current.filter((person) => {
      if (!person?.id || person.id === socket.id) return false;
      const dx = ((Number(person.x) - Number(currentPosition.x)) / 100) * width;
      const dy = ((Number(person.y) - Number(currentPosition.y)) / 100) * height;
      return Math.hypot(dx, dy) <= radiusPx;
    });

    setNearbyCount(nearby.length);
    const desiredPeers = new Set();

    for (const person of nearby) {
      if (!micOnRef.current && !person.micOn) continue;
      desiredPeers.add(person.id);
      const record = createPeer(person.id);

      // A deterministic offerer prevents both browsers offering at once.
      if (!record.offered && String(socket.id) > String(person.id)) {
        record.offered = true;
        try {
          const offer = await record.pc.createOffer();
          await record.pc.setLocalDescription(offer);
          socket.emit("voice:offer", {
            to: person.id,
            offer: record.pc.localDescription,
          });
        } catch (error) {
          record.offered = false;
          console.error("Could not start voice connection:", error);
        }
      }
    }

    for (const peerId of peersRef.current.keys()) {
      if (!desiredPeers.has(peerId)) closePeer(peerId);
    }

    const localTrack = micOnRef.current
      ? localStreamRef.current?.getAudioTracks?.()[0] || null
      : null;
    for (const record of peersRef.current.values()) {
      record.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not update microphone track:", error);
      });
    }
  }, [canvasRef, closePeer, createPeer]);

  useEffect(() => {
    mountedRef.current = true;

    const onOffer = async ({ from, offer } = {}) => {
      if (!from || !offer) return;
      try {
        const record = createPeer(from);
        await record.pc.setRemoteDescription(offer);
        await flushPendingIce(record);
        const answer = await record.pc.createAnswer();
        await record.pc.setLocalDescription(answer);
        socket.emit("voice:answer", {
          to: from,
          answer: record.pc.localDescription,
        });
      } catch (error) {
        console.error("Could not answer voice call:", error);
      }
    };

    const onAnswer = async ({ from, answer } = {}) => {
      const record = peersRef.current.get(from);
      if (!record || !answer) return;
      try {
        await record.pc.setRemoteDescription(answer);
        await flushPendingIce(record);
      } catch (error) {
        console.error("Could not accept voice answer:", error);
      }
    };

    const onIce = async ({ from, candidate } = {}) => {
      if (!from || !candidate) return;
      const record = createPeer(from);
      if (!record.pc.remoteDescription) {
        record.pendingIce.push(candidate);
        return;
      }
      try {
        await record.pc.addIceCandidate(candidate);
      } catch (error) {
        console.warn("Could not add ICE candidate:", error);
      }
    };

    const onPeerLeft = ({ id } = {}) => {
      if (id) closePeer(id);
    };

    const onDisconnect = () => {
      for (const peerId of peersRef.current.keys()) closePeer(peerId);
      if (mountedRef.current) setAudioStatus("Voice disconnected");
    };

    socket.on("voice:offer", onOffer);
    socket.on("voice:answer", onAnswer);
    socket.on("voice:ice", onIce);
    socket.on("user-left", onPeerLeft);
    socket.on("disconnect", onDisconnect);
    socket.on("connect", syncNearbyPeers);

    return () => {
      mountedRef.current = false;
      socket.off("voice:offer", onOffer);
      socket.off("voice:answer", onAnswer);
      socket.off("voice:ice", onIce);
      socket.off("user-left", onPeerLeft);
      socket.off("disconnect", onDisconnect);
      socket.off("connect", syncNearbyPeers);
      for (const peerId of peersRef.current.keys()) closePeer(peerId);
      localStreamRef.current?.getTracks?.().forEach((track) => track.stop());
      localStreamRef.current = null;
    };
  }, [closePeer, createPeer, flushPendingIce, syncNearbyPeers]);

  useEffect(() => {
    syncNearbyPeers();
  }, [remoteUsers, position, range, micOn, syncNearbyPeers]);

  // Recalculate physical distance whenever the responsive canvas changes size.
  useEffect(() => {
    const element = canvasRef?.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => syncNearbyPeers());
    observer.observe(element);
    return () => observer.disconnect();
  }, [canvasRef, syncNearbyPeers]);

  const toggleMic = useCallback(async () => {
    setMicError("");

    if (micOnRef.current) {
      micOnRef.current = false;
      localStreamRef.current?.getAudioTracks?.().forEach((track) => {
        track.enabled = false;
      });
      setMicOn(false);
      if (socket.connected) socket.emit("mic-status", false);
      setAudioStatus("Microphone muted");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone access requires HTTPS and a supported browser.");
      setAudioStatus("Microphone unavailable");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      micOnRef.current = true;
      setMicOn(true);
      if (socket.connected) socket.emit("mic-status", true);
      setAudioStatus("Microphone enabled");
      await syncNearbyPeers();
    } catch (error) {
      console.error("Microphone permission/device error:", error);
      setMicError(
        error.name === "NotAllowedError"
          ? "Microphone permission was blocked. Allow microphone access in browser settings."
          : error.name === "NotFoundError"
            ? "No microphone was found. Connect or select a microphone."
            : "Could not access the microphone. Check browser and device settings."
      );
      setAudioStatus("Microphone unavailable");
    }
  }, [syncNearbyPeers]);

  const unlockAudio = useCallback(async () => {
    let played = 0;
    for (const audio of audioElementsRef.current.values()) {
      try {
        await audio.play();
        played += 1;
      } catch (error) {
        console.warn("Audio playback is still blocked:", error);
      }
    }
    setAudioStatus(played ? "Audio playback enabled" : "Audio ready — move near a speaking teammate");
  }, []);

  const stopMic = useCallback(() => {
    micOnRef.current = false;
    setMicOn(false);
    localStreamRef.current?.getAudioTracks?.().forEach((track) => {
      track.enabled = false;
    });
    if (socket.connected) socket.emit("mic-status", false);
  }, []);

  return {
    micOn,
    toggleMic,
    stopMic,
    audioStatus,
    micError,
    nearbyCount,
    unlockAudio,
  };
}
