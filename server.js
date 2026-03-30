const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9) + '.pdf';
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('PDF 파일만 업로드 가능합니다.'));
    }
  }
});

app.post('/api/upload', upload.single('pdf'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '파일이 업로드되지 않았습니다.' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const LANG_NAMES = {
  en: 'English',
  zh: 'Chinese (Simplified)',
  vi: 'Vietnamese',
  km: 'Khmer (Cambodian)',
  ja: 'Japanese',
  ru: 'Russian'
};

app.post('/api/translate', async (req, res) => {
  const { blocks, targetLang } = req.body;

  if (!blocks || !blocks.length || !targetLang) {
    return res.status(400).json({ error: 'blocks와 targetLang이 필요합니다.' });
  }

  const langName = LANG_NAMES[targetLang];
  if (!langName) {
    return res.status(400).json({ error: `지원하지 않는 언어: ${targetLang}` });
  }

  try {
    const client = new Anthropic();

    const textList = blocks.map((b, i) => `[${b.id}] ${b.text}`).join('\n');

    const prompt = `You are a professional document translator. Translate the following Korean text blocks into ${langName}.

IMPORTANT RULES:
1. Translate ONLY the text content. Keep the [ID] tags exactly as they are.
2. Maintain the same tone and formality level as the original.
3. For proper nouns (names, places, organizations), transliterate appropriately for ${langName}.
4. Keep numbers, dates, and special formatting intact.
5. If a text block contains only numbers, symbols, or non-Korean text, keep it as-is.
6. Return ONLY a valid JSON object mapping each ID to its translation. No other text.

Text blocks to translate:
${textList}

Return format (JSON only, no markdown):
{"${blocks[0]?.id}": "translated text", ...}`;

    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }]
    });

    const responseText = message.content[0].text.trim();

    let translations;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        translations = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('JSON not found in response');
      }
    } catch (parseErr) {
      console.error('Translation parse error:', parseErr);
      console.error('Raw response:', responseText);
      return res.status(500).json({ error: '번역 결과 파싱 실패' });
    }

    res.json({ translations });
  } catch (err) {
    console.error('Translation API error:', err);
    res.status(500).json({ error: '번역 API 오류: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log(`PDF Translator running at http://localhost:${PORT}`);
});
