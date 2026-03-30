/**
 * Main application orchestrator
 */

import { extractTextItems } from './pdfExtractor.js';
import { groupTextItems } from './textGrouper.js';
import { renderOverlays } from './overlayRenderer.js';

// Initialize pdf.js
const pdfjsLib = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs');
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';

// Make pdfjsLib available globally for pdfExtractor
window.pdfjsLib = pdfjsLib;

// State
let uploadedFileUrl = null;
let selectedLang = 'en';
let overlaysVisible = true;
let pageData = []; // { container, blocks }[]

// DOM elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const langButtons = document.getElementById('langButtons');
const translateBtn = document.getElementById('translateBtn');
const progressBar = document.getElementById('progressBar');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const viewer = document.getElementById('viewer');
const pagesContainer = document.getElementById('pagesContainer');
const toggleOverlay = document.getElementById('toggleOverlay');
const downloadBtn = document.getElementById('downloadBtn');

// File upload handlers
uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  if (e.dataTransfer.files.length) {
    fileInput.files = e.dataTransfer.files;
    handleFileSelect(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length) {
    handleFileSelect(e.target.files[0]);
  }
});

async function handleFileSelect(file) {
  if (file.type !== 'application/pdf') {
    alert('PDF 파일만 업로드 가능합니다.');
    return;
  }

  uploadArea.classList.add('has-file');
  uploadArea.querySelector('p').textContent = file.name;
  uploadArea.querySelector('.upload-hint').textContent =
    `${(file.size / 1024 / 1024).toFixed(1)}MB`;

  // Upload to server
  const formData = new FormData();
  formData.append('pdf', file);

  try {
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    uploadedFileUrl = data.url;
    translateBtn.disabled = false;
  } catch (err) {
    alert('업로드 실패: ' + err.message);
  }
}

// Language selection
langButtons.addEventListener('click', (e) => {
  if (e.target.classList.contains('lang-btn')) {
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    selectedLang = e.target.dataset.lang;
  }
});

// Translate button
translateBtn.addEventListener('click', startTranslation);

async function startTranslation() {
  if (!uploadedFileUrl) return;

  translateBtn.disabled = true;
  progressBar.style.display = 'block';
  viewer.style.display = 'none';
  pagesContainer.innerHTML = '';
  pageData = [];

  try {
    // Step 1: Load and render PDF
    updateProgress(10, 'PDF 로딩 중...');
    const pdf = await pdfjsLib.getDocument(uploadedFileUrl).promise;
    const totalPages = pdf.numPages;

    updateProgress(20, `PDF 로드 완료 (${totalPages}페이지)`);

    // Step 2: Extract text from all pages
    const allBlocks = [];
    let globalBlockIndex = 0;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      updateProgress(
        20 + (pageNum / totalPages) * 30,
        `${pageNum}/${totalPages} 페이지 텍스트 추출 중...`
      );

      const page = await pdf.getPage(pageNum);
      const scale = 2.0; // High resolution
      const viewport = page.getViewport({ scale });

      // Create page container
      const wrapper = document.createElement('div');
      wrapper.className = 'page-wrapper';
      wrapper.style.width = viewport.width + 'px';
      wrapper.style.height = viewport.height + 'px';

      // Render canvas
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');

      await page.render({ canvasContext: ctx, viewport }).promise;
      wrapper.appendChild(canvas);
      pagesContainer.appendChild(wrapper);

      // Extract and group text
      const items = await extractTextItems(page, viewport);
      const blocks = groupTextItems(items);

      // Re-index blocks globally
      blocks.forEach(b => {
        b.id = `b${globalBlockIndex++}`;
        b.pageNum = pageNum;
      });

      allBlocks.push(...blocks);
      pageData.push({ container: wrapper, blocks, pageNum });
    }

    if (allBlocks.length === 0) {
      updateProgress(100, '텍스트를 찾을 수 없습니다.');
      viewer.style.display = 'block';
      translateBtn.disabled = false;
      return;
    }

    // Step 3: Send to translation API (batch by chunks to avoid token limits)
    updateProgress(55, '번역 중...');

    const chunkSize = 50;
    const translations = {};

    for (let i = 0; i < allBlocks.length; i += chunkSize) {
      const chunk = allBlocks.slice(i, i + chunkSize);
      const progress = 55 + ((i / allBlocks.length) * 35);
      updateProgress(progress, `번역 중... (${Math.min(i + chunkSize, allBlocks.length)}/${allBlocks.length} 블록)`);

      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blocks: chunk.map(b => ({ id: b.id, text: b.text })),
          targetLang: selectedLang
        })
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      Object.assign(translations, data.translations);
    }

    // Step 4: Render overlays
    updateProgress(92, '오버레이 렌더링 중...');

    for (const pd of pageData) {
      const pageTranslations = {};
      for (const block of pd.blocks) {
        if (translations[block.id]) {
          pageTranslations[block.id] = translations[block.id];
        }
      }
      renderOverlays(pd.container, pd.blocks, pageTranslations, selectedLang);
    }

    updateProgress(100, '번역 완료!');
    viewer.style.display = 'block';
    overlaysVisible = true;

  } catch (err) {
    console.error('Translation error:', err);
    updateProgress(0, '오류: ' + err.message);
  } finally {
    translateBtn.disabled = false;
  }
}

function updateProgress(percent, text) {
  progressFill.style.width = percent + '%';
  progressText.textContent = text;
}

// Toggle overlay visibility
toggleOverlay.addEventListener('click', () => {
  overlaysVisible = !overlaysVisible;
  document.querySelectorAll('.overlay-layer').forEach(layer => {
    layer.classList.toggle('hidden', !overlaysVisible);
  });
  toggleOverlay.textContent = overlaysVisible ? '번역 숨기기' : '번역 표시';
});

// Download as images
downloadBtn.addEventListener('click', async () => {
  const pages = pagesContainer.querySelectorAll('.page-wrapper');

  for (let i = 0; i < pages.length; i++) {
    const wrapper = pages[i];
    const canvas = wrapper.querySelector('canvas');
    const overlayLayer = wrapper.querySelector('.overlay-layer');

    // Create a new canvas combining the PDF and overlays
    const mergedCanvas = document.createElement('canvas');
    mergedCanvas.width = canvas.width;
    mergedCanvas.height = canvas.height;
    const ctx = mergedCanvas.getContext('2d');

    // Draw PDF
    ctx.drawImage(canvas, 0, 0);

    // Draw overlays if visible
    if (overlaysVisible && overlayLayer) {
      const overlays = overlayLayer.querySelectorAll('.text-block-overlay');
      overlays.forEach(el => {
        const left = parseFloat(el.style.left);
        const top = parseFloat(el.style.top);
        const width = parseFloat(el.style.width);
        const height = parseFloat(el.style.height);
        const fontSize = parseFloat(el.style.fontSize);
        const text = el.textContent;

        // Draw white background
        ctx.fillStyle = 'white';
        ctx.fillRect(left, top, width, height);

        // Draw text
        ctx.fillStyle = 'black';
        ctx.font = `${fontSize}px sans-serif`;
        ctx.textBaseline = 'top';

        // Simple word wrap for canvas
        const words = text.split('');
        let line = '';
        let lineY = top + 2;
        const lineHeight = fontSize * 1.2;

        for (const char of words) {
          const testLine = line + char;
          const metrics = ctx.measureText(testLine);
          if (metrics.width > width - 4 && line) {
            ctx.fillText(line, left + 2, lineY);
            line = char;
            lineY += lineHeight;
            if (lineY + lineHeight > top + height) break;
          } else {
            line = testLine;
          }
        }
        if (line && lineY + lineHeight <= top + height + lineHeight) {
          ctx.fillText(line, left + 2, lineY);
        }
      });
    }

    // Download
    const link = document.createElement('a');
    link.download = `translated-page-${i + 1}.png`;
    link.href = mergedCanvas.toDataURL('image/png');
    link.click();
  }
});
