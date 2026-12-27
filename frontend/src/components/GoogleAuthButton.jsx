import { useLayoutEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';

const MAX_BUTTON_WIDTH = 340;

export default function GoogleAuthButton({ onSuccess, onError, text }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateWidth = () => {
      setWidth(Math.min(MAX_BUTTON_WIDTH, Math.floor(container.getBoundingClientRect().width)));
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} style={{ display: 'flex', justifyContent: 'center', width: '100%', minWidth: 0 }}>
      {width > 0 && (
        <GoogleLogin
          key={width}
          onSuccess={onSuccess}
          onError={onError}
          useOneTap
          shape="rectangular"
          theme="outline"
          text={text}
          width={String(width)}
        />
      )}
    </div>
  );
}