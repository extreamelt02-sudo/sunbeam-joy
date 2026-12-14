import { CompanionAccessory, CompanionSpecies, SanctuaryPattern, SanctuarySpecies } from '../data/content';
import { PetGrowthStage } from '../services/sunbeamStore';

function drawPatternOverlay(
  ctx: CanvasRenderingContext2D,
  pattern: SanctuaryPattern,
  secondaryColor: string,
  bodyX: number,
  bodyY: number,
  rx: number,
  ry: number,
) {
  if (pattern === 'solid') return;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bodyX, bodyY, Math.max(8, rx - 3), Math.max(8, ry - 3), 0, 0, Math.PI * 2);
  ctx.clip();

  if (pattern === 'speckles') {
    ctx.fillStyle = secondaryColor;
    const dots = [
      [-0.45, -0.2, 6],
      [0.38, -0.28, 7],
      [-0.18, 0.25, 8],
      [0.42, 0.22, 6],
      [0, -0.42, 5],
    ];
    dots.forEach(([ox, oy, r]) => {
      ctx.beginPath();
      ctx.arc(bodyX + ox * rx, bodyY + oy * ry, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (pattern === 'stripes') {
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    [-0.4, 0, 0.4].forEach((oy) => {
      ctx.beginPath();
      ctx.moveTo(bodyX - rx * 0.72, bodyY + oy * ry);
      ctx.quadraticCurveTo(bodyX, bodyY + oy * ry - 8, bodyX + rx * 0.72, bodyY + oy * ry);
      ctx.stroke();
    });
  } else if (pattern === 'heart') {
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    const hx = bodyX;
    const hy = bodyY + 2;
    ctx.moveTo(hx, hy + 16);
    ctx.bezierCurveTo(hx - 24, hy - 2, hx - 14, hy - 22, hx, hy - 9);
    ctx.bezierCurveTo(hx + 14, hy - 22, hx + 24, hy - 2, hx, hy + 16);
    ctx.fill();
  } else if (pattern === 'ombre') {
    const grad = ctx.createLinearGradient(bodyX, bodyY - ry, bodyX, bodyY + ry);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, secondaryColor);
    ctx.fillStyle = grad;
    ctx.fillRect(bodyX - rx, bodyY - ry, rx * 2, ry * 2);
  }
  ctx.restore();
}

function drawStudioAccessory(
  ctx: CanvasRenderingContext2D,
  accessory: string,
  headTopY: number,
  eyeY: number,
  neckY: number,
) {
  ctx.save();
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 3.5;
  if (accessory === 'crown') {
    ctx.fillStyle = '#F7C948';
    ctx.beginPath();
    ctx.moveTo(-26, headTopY + 6);
    ctx.lineTo(-22, headTopY - 22);
    ctx.lineTo(-8, headTopY - 8);
    ctx.lineTo(0, headTopY - 28);
    ctx.lineTo(8, headTopY - 8);
    ctx.lineTo(22, headTopY - 22);
    ctx.lineTo(26, headTopY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'scarf') {
    ctx.fillStyle = '#AC5338';
    ctx.beginPath();
    ctx.roundRect(-40, neckY - 4, 80, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(14, neckY + 6, 18, 30, 7);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'glasses') {
    ctx.fillStyle = 'rgba(255, 253, 249, 0.45)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(-19, eyeY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, eyeY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, eyeY);
    ctx.lineTo(6, eyeY);
    ctx.stroke();
  } else if (accessory === 'flower_crown') {
    [-26, -9, 9, 26].forEach((fx, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#F29EB1' : '#FCE29C';
      ctx.beginPath();
      ctx.arc(fx, headTopY + 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (accessory === 'wizard_hat' || accessory === 'hat') {
    ctx.fillStyle = '#4B447A';
    ctx.beginPath();
    ctx.ellipse(0, headTopY + 2, 46, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, headTopY);
    ctx.lineTo(0, headTopY - 56);
    ctx.lineTo(26, headTopY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStudioAnimalOnCanvas(
  ctx: CanvasRenderingContext2D,
  species: CompanionSpecies | SanctuarySpecies,
  primaryColor: string,
  secondaryColor: string,
  pattern: SanctuaryPattern,
  accessory: CompanionAccessory | string,
  growthStage: PetGrowthStage,
  cx: number,
  cy: number,
  scale = 1,
) {
  const stageScale = growthStage === 'baby' ? 0.9 : growthStage === 'juvenile' ? 1.0 : 1.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale * stageScale, scale * stageScale);
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  let headTopY = -80;
  let eyeY = -36;
  let neckY = 4;

  if (species === 'sprout') {
    ctx.fillStyle = '#C86D51';
    ctx.beginPath();
    ctx.moveTo(-48, 10);
    ctx.lineTo(48, 10);
    ctx.lineTo(36, 78);
    ctx.lineTo(-36, 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#3A543D';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -56);
    ctx.stroke();

    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 4.5;
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(-30, -44, 32, 16, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(30, -44, 32, 16, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    headTopY = -66;
    eyeY = 42;
    neckY = 10;
  } else if (species === 'flamingo') {
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(12, 24);
    ctx.bezierCurveTo(22, -20, -24, -36, -6, -64);
    ctx.stroke();

    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 4.5;
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(12, 34, 56, 36, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPatternOverlay(ctx, pattern, secondaryColor, 12, 34, 56, 36);

    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.ellipse(18, 34, 32, 18, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.arc(-6, -62, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2D2622';
    ctx.beginPath();
    ctx.moveTo(-28, -62);
    ctx.quadraticCurveTo(-52, -56, -46, -40);
    ctx.quadraticCurveTo(-32, -46, -26, -54);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2D2622';
    ctx.beginPath();
    ctx.arc(-14, -66, 4.5, 0, Math.PI * 2);
    ctx.fill();
    headTopY = -88;
    eyeY = -66;
    neckY = -36;
  } else if (species === 'toucan') {
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(-6, 34, 48, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPatternOverlay(ctx, pattern, secondaryColor, -6, 34, 48, 42);

    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.arc(-4, -24, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.ellipse(-8, -4, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F29F3D';
    ctx.beginPath();
    ctx.moveTo(24, -38);
    ctx.quadraticCurveTo(78, -34, 72, -8);
    ctx.lineTo(24, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2D2622';
    ctx.beginPath();
    ctx.arc(8, -28, 5, 0, Math.PI * 2);
    ctx.fill();
    headTopY = -62;
    eyeY = -28;
    neckY = 4;
  } else if (species === 'snake') {
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(-54, 62);
    ctx.bezierCurveTo(60, 62, 60, 22, 0, 22);
    ctx.bezierCurveTo(-50, 22, -45, -18, 0, -24);
    ctx.stroke();

    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 4;
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, -34, 40, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPatternOverlay(ctx, pattern, secondaryColor, 0, -34, 40, 32);

    ctx.fillStyle = '#2D2622';
    ctx.beginPath();
    ctx.arc(-15, -36, 5, 0, Math.PI * 2);
    ctx.arc(15, -36, 5, 0, Math.PI * 2);
    ctx.fill();
    headTopY = -66;
    eyeY = -36;
    neckY = -2;
  } else {
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, 36, 58, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPatternOverlay(ctx, pattern, secondaryColor, 0, 36, 58, 44);

    if (species === 'elephant') {
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.ellipse(-52, -32, 26, 34, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(52, -32, 26, 34, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (species === 'axolotl') {
      ctx.fillStyle = secondaryColor;
      [-1, 1].forEach((side) => {
        [-18, 0, 18].forEach((dy) => {
          ctx.beginPath();
          ctx.ellipse(side * 54, -32 + dy, 16, 7, side * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
    } else if (species === 'lion') {
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.arc(0, -32, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const isRoundEar = species === 'redpanda' || species === 'chameleon' || species === 'tiger';
      ctx.fillStyle = isRoundEar ? secondaryColor : primaryColor;
      if (isRoundEar) {
        ctx.beginPath();
        ctx.arc(-34, -68, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(34, -68, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-42, -52);
        ctx.lineTo(-32, -96);
        ctx.lineTo(-8, -68);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(42, -52);
        ctx.lineTo(32, -96);
        ctx.lineTo(8, -68);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, -32, 46, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, -20, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (species === 'elephant') {
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.moveTo(-8, -24);
      ctx.quadraticCurveTo(-6, 12, 16, 10);
      ctx.lineWidth = 14;
      ctx.strokeStyle = primaryColor;
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2D2622';
    }

    ctx.fillStyle = '#2D2622';
    ctx.beginPath();
    ctx.arc(-18, -36, 5, 0, Math.PI * 2);
    ctx.arc(18, -36, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -20, 7, 0.2, Math.PI - 0.2);
    ctx.stroke();

    headTopY = -74;
    eyeY = -36;
    neckY = 4;
  }

  drawStudioAccessory(ctx, accessory, headTopY, eyeY, neckY);
  ctx.restore();
}
