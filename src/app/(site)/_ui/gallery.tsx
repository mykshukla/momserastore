"use client";

import Image from "next/image";
import { useState } from "react";
import { site } from "./styles";

/** Product photos: one large picture and thumbnails that switch it. */
export function Gallery({ images }: { images: { path: string; alt: string }[] }) {
  const [i, setI] = useState(0);
  const main = images[i];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-square overflow-hidden rounded-[20px] bg-rose">
        {main ? (
          <Image src={`/media/${main.path}`} alt={main.alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
        ) : (
          <span className="placeholder-stripes absolute inset-0" />
        )}
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-4 gap-2.5">
          {images.map((img, n) => (
            <li key={img.path}>
              <button
                type="button"
                aria-label={`Show picture ${n + 1}: ${img.alt}`}
                aria-pressed={n === i}
                onClick={() => setI(n)}
                className={`${site.focus} relative block aspect-square w-full overflow-hidden rounded-xl border-2 ${n === i ? "border-grape" : "border-transparent"}`}
              >
                <Image src={`/media/${img.path}`} alt="" fill sizes="25vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
