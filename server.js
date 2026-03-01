const express = require('express');
const { Client } = require('@notionhq/client');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static('public'));

const notion = new Client({ auth: process.env.NOTION_API_KEY });

app.post('/lookup', async (req, res) => {
  const { word } = req.body;

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemma-3-4b-it:free',
        messages: [
          {
            role: 'user',
            content: `「${word}」という英単語について以下の3点を日本語で教えてください。JSONのみ返してください。
{
  "general": "一般的な意味（1-2文）",
  "programming": "プログラミング用語としての意味（1-2文）",
  "hint": "一般的な意味とプログラミングの意味の結びつけ方・覚え方のヒント（1文）"
}`
          }
        ]
      })
    });

    const data = await response.json();
    console.log('APIレスポンス:', JSON.stringify(data, null, 2));
    
    if (!data.choices || !data.choices[0]) {
      throw new Error('APIからの応答が不正です: ' + JSON.stringify(data));
    }

    const text = data.choices[0].message.content;
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    await notion.pages.create({
      parent: { database_id: process.env.NOTION_DATABASE_ID },
      properties: {
        Name: { title: [{ text: { content: word } }] },
        '一般的な意味': { rich_text: [{ text: { content: parsed.general } }] },
        'プログラミングの意味': { rich_text: [{ text: { content: parsed.programming } }] },
        '覚え方のヒント': { rich_text: [{ text: { content: parsed.hint } }] },
      },
    });

    res.json({ success: true, data: parsed });
  } catch (err) {
    console.error('エラー詳細:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/credits', async (req, res) => {
  const response = await fetch('https://openrouter.ai/api/v1/auth/key', {
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
    }
  });
  const data = await response.json();
  res.json(data);
});

app.listen(3000, () => {
  console.log('サーバー起動中: http://localhost:3000');
});