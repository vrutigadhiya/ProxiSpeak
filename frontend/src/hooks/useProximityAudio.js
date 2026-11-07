import { useEffect, useRef, useState } from "react";
import socket from "../services/socket";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

function distanceBetween(a, b) {
  return Math.hypot((Number(a?.x) || 0) - (Number(b?.x) || 0), (Number(a?.y) || 0) - (Number(b?.y) || 0));
}

/** Mesh WebRTC audio. Peers are created only while both avatars are inside range. */
export default function useProximityAudio({ enabled, position, remoteUsers, range, volume }) {
  const peersRef = useRef(new Map());
  const streamRef = useRef(null);
  const [audioError, setAudioError] = useState("");
  const [nearbyCount, setNearbyCount] = useState(0);
  const [audioState, setAudioState] = useState("Audio is off");

  useEffect(() => {
    if (!enabled) {
      setAudioState("Microphone is off");
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      peersRef.current.forEach(({ pc }) => {
        const audioSender = pc.getSenders().find((sender) => sender.track?.kind === "audio" || sender.track === null);
        if (audioSender) audioSender.replaceTrack(null).catch(() => {});
      });
      return undefined;
    }

    let cancelled = false;
    setAudioState("Requesting microphone…");
    navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getAudioTracks()[0];
        peersRef.current.forEach(({ pc, transceiver }) => {
          if (transceiver?.sender) transceiver.sender.replaceTrack(track).catch((error) => console.warn("Could not attach microphone:", error));
        });
        setAudioError("");
        setAudioState("Microphone is active");
      })
      .catch((error) => {
        if (cancelled) return;
        setAudioError(error.name === "NotAllowedError" ? "Microphone permission was denied. Allow microphone access in your browser." : "Could not access your microphone. Check your audio device and browser permissions.");
        setAudioState("Microphone unavailable");
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [enabled]);

  useEffect(() => {
    const closePeer = (peerId) => {
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      entry.audio?.pause?.();
      if (entry.audio) {
        entry.audio.srcObject = null;
        entry.audio.remove();
      }
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.close();
      peersRef.current.delete(peerId);
    };

    const createPeer = (peerId) => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const transceiver = pc.addTransceiver("audio", { direction: "sendrecv" });
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.playsInline = true;
      audio.volume = Math.max(0, Math.min(1, Number(volume) / 100));
      audio.dataset.proxispeakPeer = peerId;
      document.body.appendChild(audio);

      const entry = { pc, transceiver, audio, makingOffer: false, ignoreOffer: false, polite: socket.id.localeCompare(peerId) > 0 };
      peersRef.current.set(peerId, entry);

      const localTrack = streamRef.current?.getAudioTracks?.()[0];
      if (localTrack) transceiver.sender.replaceTrack(localTrack).catch(() => {});

      pc.onicecandidate = ({ candidate }) => {
        if (candidate && socket.connected) socket.emit("voice:signal", { target: peerId, signal: { candidate } });
      };
      pc.ontrack = (event) => {
  const remoteStream =
    event.streams?.[0] || new MediaStream([event.track]);

  audio.srcObject = remoteStream;

  audio.play().catch((error) => {
    console.warn("Audio playback blocked:", error);
    setAudioState("Click Enable mic to allow audio playback");
  });
};
      pc.onconnectionstatechange = () => {
        if (["failed", "closed", "disconnected"].includes(pc.connectionState)) {
          if (pc.connectionState !== "disconnected") closePeer(peerId);
        }
      };
      pc.onnegotiationneeded = async () => {
        // Deterministic offerer prevents both clients from starting negotiation.
        if (socket.id.localeCompare(peerId) > 0) return;
        try {
          entry.makingOffer = true;
          await pc.setLocalDescription();
          socket.emit("voice:signal", { target: peerId, signal: { description: pc.localDescription } });
        } catch (error) {
          console.warn("Voice negotiation failed:", error);
        } finally {
          entry.makingOffer = false;
        }
      };
      return entry;
    };

    const onSignal = async ({ from, signal } = {}) => {
      if (!from || !signal) return;
      const sender = (remoteUsers || []).find((person) => person.id === from);
      if (!sender || distanceBetween(position, sender) > range) return;
      let entry = peersRef.current.get(from);
      if (!entry) entry = createPeer(from);
      const { pc } = entry;
      try {
        if (signal.description) {
          const description = signal.description;
          const readyForOffer = !entry.makingOffer && (pc.signalingState === "stable" || entry.isSettingRemoteAnswerPending);
          const offerCollision = description.type === "offer" && !readyForOffer;
          entry.ignoreOffer = !entry.polite && offerCollision;
          if (entry.ignoreOffer) return;
          entry.isSettingRemoteAnswerPending = description.type === "answer";
          await pc.setRemoteDescription(description);
          entry.isSettingRemoteAnswerPending = false;
          if (description.type === "offer") {
            await pc.setLocalDescription();
            socket.emit("voice:signal", { target: from, signal: { description: pc.localDescription } });
          }
        } else if (signal.candidate) {
          try { await pc.addIceCandidate(signal.candidate); }
          catch (error) { if (!entry.ignoreOffer) throw error; }
        }
      } catch (error) {
        console.warn("Could not process voice signal:", error);
      }
    };

    socket.on("voice:signal", onSignal);

    const nearby = (remoteUsers || []).filter((person) => person?.id && person.id !== socket.id && distanceBetween(position, person) <= range);
    const nearbyIds = new Set(nearby.map((person) => person.id));
    setNearbyCount(nearby.length);

    peersRef.current.forEach((_entry, peerId) => {
      if (!nearbyIds.has(peerId)) closePeer(peerId);
    });

    if (socket.connected) {
      nearby.forEach((person) => {
        if (!peersRef.current.has(person.id)) createPeer(person.id);
      });
    }

    peersRef.current.forEach(({ audio }) => {
      audio.volume = Math.max(0, Math.min(1, Number(volume) / 100));
    });

    return () => {
      socket.off("voice:signal", onSignal);
    };
  }, [position, remoteUsers, range, volume]);

  useEffect(() => () => {
    peersRef.current.forEach(({ pc, audio }) => {
      pc.close();
      audio?.pause?.();
      if (audio) {
        audio.srcObject = null;
        audio.remove();
      }
    });
    peersRef.current.clear();
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
  }, []);

  return { nearbyCount, audioError, audioState };
}
