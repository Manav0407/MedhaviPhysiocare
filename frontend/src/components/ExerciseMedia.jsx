import { useEffect, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiX } from 'react-icons/fi';

export default function ExerciseMedia({ media, title, removedMediaIds, onToggleRemove }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const isViewerOpen = activeIndex !== null;

  useEffect(() => {
    if (!isViewerOpen) return undefined;

    const handleKeyDown = event => {
      if (event.key === 'Escape') setActiveIndex(null);
      if (event.key === 'ArrowLeft')
        setActiveIndex(index => (index - 1 + media.length) % media.length);
      if (event.key === 'ArrowRight')
        setActiveIndex(index => (index + 1) % media.length);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isViewerOpen, media.length]);

  const activeMedia = isViewerOpen ? media[activeIndex] : null;

  return (
    <>
      <div className={`exercise-media${media.length > 1 ? ' exercise-media-multiple' : ''}`}>
        {media.map((item, index) => (
          <div key={item.publicId} className="exercise-media-item">
            <button
              type="button"
              className="exercise-media-open"
              onClick={() => setActiveIndex(index)}
              aria-label={`View ${title} ${item.mediaType === 'video' ? 'video' : 'image'} ${index + 1} of ${media.length}`}
            >
              {item.mediaType === 'video' ? (
                <video
                  muted
                  playsInline
                  preload="metadata"
                  src={item.url}
                  aria-hidden="true"
                  className="exercise-media-video"
                />
              ) : (
                <img
                  src={item.url}
                  alt={`${title} exercise demonstration`}
                  loading="lazy"
                  className="exercise-media-image"
                />
              )}
            </button>
            {onToggleRemove && (
              <label className="exercise-media-remove-overlay">
                <input
                  type="checkbox"
                  checked={removedMediaIds?.has(item.publicId) || false}
                  onChange={() => onToggleRemove(item)}
                />
                <span>Remove</span>
              </label>
            )}
          </div>
        ))}
      </div>

      {activeMedia && (
        <div
          className="exercise-viewer-overlay"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setActiveIndex(null);
          }}
        >
          <div className="exercise-viewer" role="dialog" aria-modal="true" aria-label={`${title} media viewer`}>
            <button
              type="button"
              className="exercise-viewer-close"
              onClick={() => setActiveIndex(null)}
              aria-label="Close media viewer"
            >
              <FiX />
            </button>
            {media.length > 1 && (
              <>
                <button
                  type="button"
                  className="exercise-viewer-nav exercise-viewer-previous"
                  onClick={() => setActiveIndex(index => (index - 1 + media.length) % media.length)}
                  aria-label="Previous media"
                >
                  <FiChevronLeft />
                </button>
                <button
                  type="button"
                  className="exercise-viewer-nav exercise-viewer-next"
                  onClick={() => setActiveIndex(index => (index + 1) % media.length)}
                  aria-label="Next media"
                >
                  <FiChevronRight />
                </button>
              </>
            )}
            {activeMedia.mediaType === 'video' ? (
              <video
                key={activeMedia.publicId}
                controls
                autoPlay
                src={activeMedia.url}
                className="exercise-viewer-content"
                aria-label={`${title} exercise video`}
              />
            ) : (
              <img
                src={activeMedia.url}
                alt={`${title} exercise ${activeIndex + 1}`}
                className="exercise-viewer-content"
              />
            )}
            <div className="exercise-viewer-caption">
              <span>{title}</span>
              <span>{activeIndex + 1} / {media.length}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
