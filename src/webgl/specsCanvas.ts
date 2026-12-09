// Photorealistic Interactive 8-Slice Stone-Oven Pizza Canvas
export function initSpecsCanvas(
  canvas: HTMLCanvasElement | null,
  pizzaImageUrl?: string
): () => void {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const prefersReduced = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  let angle = 0.08;
  let targetHover = 0;
  let hoverProgress = 0;
  let rafId = 0;
  let imageReady = false;

  const pizzaImg = new Image();
  pizzaImg.crossOrigin = 'anonymous';
  pizzaImg.decoding = 'async';
  pizzaImg.onload = () => {
    imageReady = true;
    if (prefersReduced) {
      draw();
    }
  };
  if (pizzaImageUrl) {
    pizzaImg.src = pizzaImageUrl;
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const onEnter = () => {
    targetHover = 1;
  };
  const onLeave = () => {
    targetHover = 0;
  };

  const parent = canvas.parentElement;
  parent?.addEventListener('pointerenter', onEnter);
  parent?.addEventListener('pointerleave', onLeave);
  window.addEventListener('resize', resize, { passive: true });
  resize();

  const draw = () => {
    resize();
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);

    if (!prefersReduced) {
      hoverProgress += (targetHover - hoverProgress) * 0.09;
      angle += 0.0022 + hoverProgress * 0.0045;
    }

    const isWide = w > h * 1.15;
    const cx = isWide ? w * 0.58 : w * 0.5;
    const cy = h * 0.44;
    const drawRadius = Math.min(w * 0.43, h * 0.46);

    // Rich charcoal slate hearth background matching the stone surface
    const bgGrad = ctx.createRadialGradient(
      cx,
      cy,
      drawRadius * 0.15,
      cx,
      cy,
      Math.max(w, h) * 0.9
    );
    bgGrad.addColorStop(0, '#23282d');
    bgGrad.addColorStop(0.55, '#15181c');
    bgGrad.addColorStop(1, '#0d0f12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm brick-oven ambient glow behind the pizza
    const emberGrad = ctx.createRadialGradient(
      cx,
      cy,
      drawRadius * 0.25,
      cx,
      cy,
      drawRadius * 1.35
    );
    emberGrad.addColorStop(0, `rgba(212, 82, 48, ${0.14 + hoverProgress * 0.1})`);
    emberGrad.addColorStop(0.65, 'rgba(158, 47, 36, 0.05)');
    emberGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = emberGrad;
    ctx.fillRect(0, 0, w, h);

    if (imageReady && pizzaImg.naturalWidth > 0) {
      const imgSize = Math.min(pizzaImg.naturalWidth, pizzaImg.naturalHeight);
      // The pizza occupies ~86% of the square photo width (radius ~ 0.43 * imgSize)
      const srcRadius = imgSize * 0.435;
      const scaleToCanvas = drawRadius / srcRadius;
      const slices = 8;
      const sliceAngle = (Math.PI * 2) / slices;
      const explodeDist = drawRadius * (0.012 + hoverProgress * 0.065);

      for (let s = 0; s < slices; s++) {
        const startA = s * sliceAngle;
        const endA = (s + 1) * sliceAngle;
        const midA = startA + sliceAngle * 0.5;
        const rotatedMidA = midA + angle;

        const offsetX = Math.cos(rotatedMidA) * explodeDist;
        const offsetY = Math.sin(rotatedMidA) * explodeDist;

        // Soft realistic drop shadow beneath each individual slice
        ctx.save();
        ctx.translate(cx + offsetX, cy + offsetY + drawRadius * 0.045);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, drawRadius * 0.99, startA + 0.012, endA - 0.012);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
        ctx.filter = 'blur(6px)';
        ctx.fill();
        ctx.restore();

        // Clipped photographic pizza wedge slice
        ctx.save();
        ctx.translate(cx + offsetX, cy + offsetY);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, drawRadius, startA + 0.008, endA - 0.008);
        ctx.closePath();
        ctx.clip();

        const destSize = imgSize * scaleToCanvas;
        ctx.drawImage(
          pizzaImg,
          0,
          0,
          imgSize,
          imgSize,
          -destSize / 2,
          -destSize / 2,
          destSize,
          destSize
        );
        ctx.restore();
      }
    }

    if (!prefersReduced) {
      rafId = requestAnimationFrame(draw);
    }
  };

  rafId = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(rafId);
    parent?.removeEventListener('pointerenter', onEnter);
    parent?.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('resize', resize);
  };
}
