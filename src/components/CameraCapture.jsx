import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';

async function loadImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Some image formats need the browser's image decoder instead.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToDataUrl(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The selected image could not be compressed.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('The compressed image could not be read.'));
      reader.readAsDataURL(blob);
    }, 'image/jpeg', 0.82);
  });
}

function captureFrame(video) {
  if (!video.videoWidth || !video.videoHeight) {
    return Promise.reject(new Error('The camera is still starting. Try again in a moment.'));
  }

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Camera capture is not available in this browser.'));

  context.drawImage(video, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The photo could not be captured.'));
    }, 'image/jpeg', 0.9);
  });
}

async function compressImage(file) {
  const image = await loadImage(file);
  const maxDimension = 1440;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image compression is not available in this browser.');

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return canvasToDataUrl(canvas);
}

function stopStream(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

function cameraErrorMessage(error) {
  if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
    return 'Camera permission was denied. Allow camera access or choose a photo from your gallery.';
  }
  if (error.name === 'NotFoundError') {
    return 'No camera was found. Choose a photo from your gallery instead.';
  }
  if (error.name === 'NotReadableError') {
    return 'The camera is already in use. Close other camera apps and try again.';
  }
  if (error.name === 'SecurityError') {
    return 'Camera access requires a secure connection. Choose a photo from your gallery instead.';
  }
  return error.message || 'The camera could not be opened. Choose a photo from your gallery instead.';
}

export default function CameraCapture({ initialPhoto, onChange }) {
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const requestId = useRef(0);
  const [preview, setPreview] = useState(initialPhoto || null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPreview(initialPhoto || null);
  }, [initialPhoto]);

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return undefined;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video.play().catch(() => {
      setError('The live camera preview could not start. Close the camera and try again.');
    });

    return () => {
      video.srcObject = null;
    };
  }, [cameraOpen]);

  useEffect(() => () => {
    requestId.current += 1;
    stopStream(streamRef.current);
  }, []);

  function closeCamera() {
    requestId.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraLoading(false);
    setCameraReady(false);
  }

  async function openCamera() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not available in this browser. Choose a photo from your gallery instead.');
      return;
    }

    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    setCameraReady(false);
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });

      if (currentRequest !== requestId.current) {
        stopStream(stream);
        return;
      }

      streamRef.current = stream;
      setCameraOpen(true);
    } catch (cameraError) {
      if (currentRequest === requestId.current) setError(cameraErrorMessage(cameraError));
    } finally {
      if (currentRequest === requestId.current) setCameraLoading(false);
    }
  }

  async function saveImage(file) {
    setError('');
    setLoading(true);
    try {
      if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
      const compressed = await compressImage(file);
      setPreview(compressed);
      onChange(compressed);
    } catch (imageError) {
      console.error('Photo processing failed:', imageError);
      setError(imageError.message || 'The photo could not be processed. Try another image.');
    } finally {
      setLoading(false);
    }
  }

  async function capturePhoto() {
    if (!videoRef.current) return;
    setError('');
    setLoading(true);
    try {
      const photo = await captureFrame(videoRef.current);
      closeCamera();
      await saveImage(photo);
    } catch (captureError) {
      closeCamera();
      setError(captureError.message || 'The photo could not be captured.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGalleryChange(event) {
    const file = event.target.files?.[0];
    if (file) await saveImage(file);
    event.target.value = '';
  }

  function removePhoto() {
    setPreview(null);
    setError('');
    onChange(null);
  }

  return (
    <section className="camera-capture" aria-label="Waypoint photo">
      {cameraOpen ? (
        <video
          ref={videoRef}
          className="camera-preview"
          autoPlay
          playsInline
          muted
          aria-label="Live camera preview"
          onLoadedMetadata={() => setCameraReady(true)}
        />
      ) : preview ? (
        <img className="camera-preview" src={preview} alt="Waypoint preview" />
      ) : (
        <div className="camera-placeholder"><Camera size={24} /><span>No photo selected</span></div>
      )}
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept="image/*"
        onChange={handleGalleryChange}
      />
      <div className="camera-actions">
        {cameraOpen ? (
          <>
            <button className="button primary" type="button" disabled={loading || !cameraReady} onClick={capturePhoto}>
              <Camera size={16} /> {loading ? 'Saving photo…' : cameraReady ? 'Capture' : 'Starting camera…'}
            </button>
            <button className="button secondary" type="button" disabled={loading} onClick={closeCamera}>
              <X size={15} /> Close camera
            </button>
          </>
        ) : (
          <>
            <button className="button secondary" type="button" disabled={loading || cameraLoading} onClick={openCamera}>
              <Camera size={16} /> {cameraLoading ? 'Opening camera…' : 'Take Photo'}
            </button>
            <button className="button secondary" type="button" disabled={loading || cameraLoading} onClick={() => inputRef.current?.click()}>
              <ImagePlus size={16} /> Choose from Gallery
            </button>
            {preview && <button className="button secondary" type="button" disabled={loading} onClick={removePhoto}><Trash2 size={15} /> Remove</button>}
          </>
        )}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <p className="camera-hint">Photos are resized and compressed before saving on this device.</p>
    </section>
  );
}
