import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';

async function loadImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to the image element for browsers that cannot decode this format as a bitmap.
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

export default function CameraCapture({ initialPhoto, onChange }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(initialPhoto || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPreview(initialPhoto || null);
  }, [initialPhoto]);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const compressed = await compressImage(file);
      setPreview(compressed);
      onChange(compressed);
    } catch (captureError) {
      console.error('Photo capture failed:', captureError);
      setError(captureError.message || 'The photo could not be processed. Try another image.');
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  }

  function removePhoto() {
    setPreview(null);
    setError('');
    onChange(null);
  }

  return (
    <section className="camera-capture" aria-label="Waypoint photo">
      {preview ? (
        <img className="camera-preview" src={preview} alt="Waypoint preview" />
      ) : (
        <div className="camera-placeholder"><Camera size={24} /><span>No photo selected</span></div>
      )}
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
      />
      <div className="camera-actions">
        <button className="button secondary" type="button" disabled={loading} onClick={() => inputRef.current?.click()}>
          {preview ? <RotateCcw size={16} /> : <ImagePlus size={16} />}
          {loading ? 'Preparing photo…' : preview ? 'Retake photo' : 'Take or choose a photo'}
        </button>
        {preview && <button className="button secondary" type="button" disabled={loading} onClick={removePhoto}><Trash2 size={15} /> Remove</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <p className="camera-hint">Photos are resized and compressed before saving on this device.</p>
    </section>
  );
}
