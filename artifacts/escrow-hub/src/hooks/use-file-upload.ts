import { useState, useCallback } from "react";

interface UploadResult {
  uploadURL: string;
  objectPath: string;
}

interface UseFileUploadOptions {
  onSuccess?: (result: UploadResult) => void;
  onError?: (err: Error) => void;
}

export function useFileUpload(opts?: UseFileUploadOptions) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const upload = useCallback(async (file: File): Promise<UploadResult | null> => {
    setUploading(true);
    setProgress(0);
    try {
      // Step 1: Get presigned URL
      const metaRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });
      if (!metaRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await metaRes.json() as UploadResult;

      // Step 2: Upload directly to GCS via presigned URL
      setProgress(30);
      await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      setProgress(100);

      const result = { uploadURL, objectPath };
      opts?.onSuccess?.(result);
      return result;
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Upload failed");
      opts?.onError?.(error);
      return null;
    } finally {
      setUploading(false);
    }
  }, [opts]);

  return { upload, uploading, progress };
}
