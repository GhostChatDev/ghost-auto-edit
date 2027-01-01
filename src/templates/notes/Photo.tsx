import { useEffect, useState } from "react";
import { Button, PhotoButton } from "#src/components/index.ts";
import { photoAddress, savePhoto } from "#src/online/photos.ts";
import type { Photo } from "./logic.ts";

// One photo on a note. Signed in: saved online, only for its owner. Otherwise it stays on this device.
export function NotePhoto({ photo, onChange }: { photo?: Photo; onChange: (p: Photo | undefined) => void }) {
  const [shown, setShown] = useState(""), [wrong, setWrong] = useState("");
  const src = photo?.src;
  useEffect(() => {
    let gone = false;
    setShown("");
    if (src) void photoAddress(src).then((a) => !gone && setShown(a), () => !gone && setWrong("The photo couldn't be loaded. Sign in and check your connection."));
    return () => { gone = true; };
  }, [src]);
  const add = async (data: string, alt: string) => {
    setWrong("");
    try {
      onChange({ src: await savePhoto(data), alt });
    } catch {
      onChange({ src: data, alt });
      setWrong("The photo couldn't be saved online, so it is kept with the note on this device.");
    }
  };
  return (
    <div className="form">
      {photo ? <>{shown ? <img src={shown} alt={photo.alt} width={240} /> : <p className="muted">{photo.alt}</p>}<Button kind="ghost" onClick={() => (setWrong(""), onChange(undefined))}>Remove photo</Button></> : <PhotoButton describe onPhoto={(data, alt) => void add(data, alt)} />}
      {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
    </div>
  );
}
