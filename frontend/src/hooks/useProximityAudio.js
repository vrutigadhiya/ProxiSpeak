
import { useCallback, useEffect, useRef, useState } from "react";
import socket from "../services/socket";

const TURN_URL = import.meta.env.VITE_TURN_URL;

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  ...(TURN_URL
    ? [
        {
          urls: TURN_URL,
          username: import.meta.env.VITE_TURN_USERNAME,
          credential: import.meta.env.VITE_TURN_CREDENTIAL,
        },
      ]
    : []),
];

export default function useProximityAudio({
  remoteUsers = [],
  position,
  range = 12,
  canvasRef,
}) {
  const [micOn, setMicOn] = useState(false);
  const [audioStatus, setAudioStatus] = useState(
    "Enable audio to hear teammates"
  );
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
  const audioUnlockedRef = useRef(false);

  micOnRef.current = micOn;
  usersRef.current = remoteUsers;
  positionRef.current = position;
  rangeRef.current = range;

  // Remove a remote audio element.
  const removeRemoteAudio = useCallback((peerId) => {
    const audio = audioElementsRef.current.get(peerId);

    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      audioElementsRef.current.delete(peerId);
    }
  }, []);

  // Close a peer connection.
  const closePeer = useCallback(
    (peerId) => {
      const record = peersRef.current.get(peerId);

      if (record) {
        record.pc.onicecandidate = null;
        record.pc.ontrack = null;
        record.pc.onconnectionstatechange = null;
        record.pc.oniceconnectionstatechange = null;

        record.pc.close();
        peersRef.current.delete(peerId);
      }

      removeRemoteAudio(peerId);
    },
    [removeRemoteAudio]
  );

  // Create one peer connection for each nearby teammate.
  const createPeer = useCallback((peerId) => {
    const existing = peersRef.current.get(peerId);

    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: ICE_SERVERS,
    });

    const audioTransceiver = pc.addTransceiver("audio", {
      direction: "sendrecv",
    });

    const record = {
      pc,
      sender: audioTransceiver.sender,
      pendingIce: [],
      offered: false,

      // WebRTC perfect-negotiation flags.
      makingOffer: false,
      ignoreOffer: false,
      isPolite: String(socket.id) < String(peerId),

      // Prevent duplicate signal processing.
      processingOffer: false,
      processingAnswer: false,
      lastRemoteOfferSdp: null,
    };

    peersRef.current.set(peerId, record);

    // Attach the microphone if it is already enabled.
    const localTrack = localStreamRef.current?.getAudioTracks?.()[0];

    if (localTrack) {
      audioTransceiver.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not attach microphone track:", error);
      });
    }

    // Send ICE candidates to the other user.
    pc.onicecandidate = (event) => {
      if (event.candidate && socket.connected) {
        socket.emit("voice:ice", {
          to: peerId,
          candidate: event.candidate,
        });
      }
    };

    // Receive remote audio.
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

      audio.play()
        .then(() => {
          if (mountedRef.current) {
            setAudioStatus("Voice connected");
          }
        })
        .catch((error) => {
          console.warn("Automatic audio playback blocked:", error);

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
        setAudioStatus(
          "Voice failed — configure a TURN server for this network"
        );
      } else if (pc.connectionState === "disconnected") {
        setAudioStatus("Reconnecting voice…");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (!mountedRef.current) return;

      if (pc.iceConnectionState === "failed") {
        setAudioStatus(
          "Network blocked direct voice — TURN server required"
        );
      }
    };

    return record;
  }, []);

  // Add ICE candidates received before the remote description.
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

  // Find nearby teammates and establish connections.
  const syncNearbyPeers = useCallback(async () => {
    if (!socket.connected || !positionRef.current) return;

    const rect = canvasRef?.current?.getBoundingClientRect?.();

    const width = rect?.width || 1000;
    const height = rect?.height || 500;

    const radiusPx =
      Math.min(width, height) * (Number(rangeRef.current) / 100);

    const currentPosition = positionRef.current;

    const nearby = usersRef.current.filter((person) => {
      if (!person?.id || person.id === socket.id) return false;

      const dx =
        ((Number(person.x) - Number(currentPosition.x)) / 100) * width;

      const dy =
        ((Number(person.y) - Number(currentPosition.y)) / 100) * height;

      return Math.hypot(dx, dy) <= radiusPx;
    });

    setNearbyCount(nearby.length);

    const desiredPeers = new Set();

    for (const person of nearby) {
      if (!micOnRef.current && !person.micOn) continue;

      desiredPeers.add(person.id);

      const record = createPeer(person.id);

      // Only one side starts the initial offer.
      // The perfect-negotiation handlers manage collisions.
      if (
        !record.offered &&
        String(socket.id) > String(person.id) &&
        record.pc.signalingState === "stable"
      ) {
        record.offered = true;
        record.makingOffer = true;

        try {
          const offer = await record.pc.createOffer();

          await record.pc.setLocalDescription(offer);

          if (socket.connected) {
            socket.emit("voice:offer", {
              to: person.id,
              offer: record.pc.localDescription,
            });
          }
        } catch (error) {
          record.offered = false;
          console.error("Could not start voice connection:", error);
        } finally {
          record.makingOffer = false;
        }
      }
    }

    // Close connections to users who are no longer nearby.
    for (const peerId of peersRef.current.keys()) {
      if (!desiredPeers.has(peerId)) {
        closePeer(peerId);
      }
    }

    // Update microphone tracks for all existing connections.
    const localTrack = micOnRef.current
      ? localStreamRef.current?.getAudioTracks?.()[0] || null
      : null;

    for (const record of peersRef.current.values()) {
      record.sender.replaceTrack(localTrack).catch((error) => {
        console.warn("Could not update microphone track:", error);
      });
    }
  }, [canvasRef, closePeer, createPeer]);

  // Register WebRTC signaling events.
  useEffect(() => {
    mountedRef.current = true;

    // Handle incoming offers.
    const onOffer = async ({ from, offer } = {}) => {
      if (!from || !offer) return;

      const record = createPeer(from);
      const pc = record.pc;

      // Ignore duplicate offers.
      if (
        record.processingOffer ||
        record.lastRemoteOfferSdp === offer.sdp
      ) {
        console.warn("Ignoring duplicate voice offer:", from);
        return;
      }

      record.processingOffer = true;

      try {
        const offerCollision =
          record.makingOffer || pc.signalingState !== "stable";

        // The impolite peer ignores colliding offers.
        record.ignoreOffer = !record.isPolite && offerCollision;

        if (record.ignoreOffer) {
          console.warn("Ignoring conflicting voice offer:", from);
          return;
        }

        // Roll back our own offer if the polite peer receives a collision.
        if (
          offerCollision &&
          record.isPolite &&
          pc.signalingState === "have-local-offer"
        ) {
          await pc.setLocalDescription({
            type: "rollback",
          });
        }

        // Do not answer if the connection is still in an invalid state.
        if (pc.signalingState !== "stable") {
          console.warn(
            "Cannot process offer in state:",
            pc.signalingState
          );
          return;
        }

        await pc.setRemoteDescription(offer);

        record.lastRemoteOfferSdp = offer.sdp;

        if (pc.signalingState !== "have-remote-offer") {
          return;
        }

        await flushPendingIce(record);

        const answer = await pc.createAnswer();

        await pc.setLocalDescription(answer);

        if (socket.connected) {
          socket.emit("voice:answer", {
            to: from,
            answer: pc.localDescription,
          });
        }
      } catch (error) {
        console.error("Could not answer voice call:", error);
      } finally {
        record.processingOffer = false;
      }
    };

    // Handle incoming answers.
    const onAnswer = async ({ from, answer } = {}) => {
      const record = peersRef.current.get(from);

      if (!record || !answer) return;

      const pc = record.pc;

      // An answer is accepted only after sending a local offer.
      if (
        record.processingAnswer ||
        pc.signalingState !== "have-local-offer"
      ) {
        console.warn(
          "Ignoring duplicate or outdated answer:",
          from,
          pc.signalingState
        );
        return;
      }

      record.processingAnswer = true;

      try {
        await pc.setRemoteDescription(answer);
        await flushPendingIce(record);
      } catch (error) {
        console.error("Could not accept voice answer:", error);
      } finally {
        record.processingAnswer = false;
      }
    };

    // Handle incoming ICE candidates.
    const onIce = async ({ from, candidate } = {}) => {
      if (!from || !candidate) return;

      const record = createPeer(from);

      if (record.ignoreOffer) return;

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
      if (id) {
        closePeer(id);
      }
    };

    const onDisconnect = () => {
      for (const peerId of peersRef.current.keys()) {
        closePeer(peerId);
      }

      if (mountedRef.current) {
        setAudioStatus("Voice disconnected");
      }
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

      for (const peerId of peersRef.current.keys()) {
        closePeer(peerId);
      }

      localStreamRef.current?.getTracks?.().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
    };
  }, [
    closePeer,
    createPeer,
    flushPendingIce,
    syncNearbyPeers,
  ]);

  // Recheck proximity when users, position, or range changes.
  useEffect(() => {
    syncNearbyPeers();
  }, [remoteUsers, position, range, micOn, syncNearbyPeers]);

  // Recalculate when the responsive canvas changes size.
  useEffect(() => {
    const element = canvasRef?.current;

    if (!element || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      syncNearbyPeers();
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [canvasRef, syncNearbyPeers]);

  // Enable or mute the local microphone.
  const toggleMic = useCallback(async () => {
    setMicError("");

    if (micOnRef.current) {
      micOnRef.current = false;

      localStreamRef.current?.getAudioTracks?.().forEach((track) => {
        track.enabled = false;
      });

      setMicOn(false);

      if (socket.connected) {
        socket.emit("mic-status", false);
      }

      setAudioStatus("Microphone muted");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(
        "Microphone access requires HTTPS and a supported browser."
      );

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

      if (socket.connected) {
        socket.emit("mic-status", true);
      }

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

  // Unlock remote audio after the user clicks Enable Audio.
  const unlockAudio = useCallback(async () => {
    audioUnlockedRef.current = true;

    let played = 0;

    for (const audio of audioElementsRef.current.values()) {
      try {
        await audio.play();
        played += 1;
      } catch (error) {
        console.warn("Audio playback is still blocked:", error);
      }
    }

    setAudioStatus(
      played
        ? "Audio playback enabled"
        : "Audio ready — move near a speaking teammate"
    );
  }, []);

  // Mute microphone without stopping the stream.
  const stopMic = useCallback(() => {
    micOnRef.current = false;
    setMicOn(false);

    localStreamRef.current?.getAudioTracks?.().forEach((track) => {
      track.enabled = false;
    });

    if (socket.connected) {
      socket.emit("mic-status", false);
    }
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
