export default function staticImageLoader({
  src,
}: {
  src: string;
  width?: number;
  quality?: number;
}): string {
  if (
    !src ||
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:")
  ) {
    return src;
  }

  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  if (basePath && src.startsWith("/") && !src.startsWith(`${basePath}/`)) {
    return `${basePath}${src}`;
  }

  return src;
}
