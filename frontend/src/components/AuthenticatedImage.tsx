import { useEffect, useState } from 'react';
import { FileImage } from 'lucide-react';
import { fetchAuthenticatedFileBlobUrl } from '../services/api';

interface AuthenticatedImageProps {
  filePath: string;
  alt: string;
  className?: string;
}

export function AuthenticatedImage({
  filePath,
  alt,
  className = '',
}: AuthenticatedImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    setFailed(false);
    setSrc(null);

    fetchAuthenticatedFileBlobUrl(filePath)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [filePath]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 bg-slate-100 text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400 ${className}`}
      >
        <FileImage className="h-7 w-7 opacity-60" />
        <span>Imagem indisponível</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={`animate-pulse bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
      />
    );
  }

  return <img src={src} alt={alt} className={className} />;
}
