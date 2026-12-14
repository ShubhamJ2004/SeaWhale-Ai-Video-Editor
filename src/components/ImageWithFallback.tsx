import React, { useEffect, useState } from 'react';

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
}

export const ImageWithFallback: React.FC<Props> = ({ src, alt, className = '', style, ...rest }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-surface-container to-studio-bg flex items-center justify-center text-on-surface-variant ${className}`}
        style={style}
        aria-label={alt}
      >
        <span className="material-symbols-outlined text-[22px] opacity-60">movie</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      onError={() => setFailed(true)}
      {...rest}
    />
  );
};
