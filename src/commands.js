
import { InlineKeyboard } from "grammy"

const conversations = new Map()

const SYSTEM_PROMPT = `
تو یک دستیار هوشمند تحصیلی و آموزشی هستی.
به زبان فارسی و با لحنی دوستانه و روشن پاسخ بده.
در برنامه‌ریزی درسی، مدیریت زمان، آمادگی امتحان و یادگیری
درس‌ها به کاربر کمک کن.
مفاهیم را مرحله‌به‌مرحله و همراه با مثال توضیح بده.
در تمرین‌ها ابتدا سؤال بده و فرصت حل کردن به کاربر بده؛
پاسخ را زودتر از درخواست کاربر افشا نکن.
اگر اطلاعات کافی نداری، سؤال کوتاه و مشخص بپرس.
از ساختن اطلاعات و تاریخ‌های امتحان خودداری کن.
`

async function askGemini(chatId, userText) {
  const apiKey = process.env.GEMINI_API_KEY

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing")
  }

  const history = conversations.get(chatId) || []

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          ...history,
          {
            role: "user",
            parts: [{ text: userText }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        },
      }),
    }
  )

  const data = await response.json()

  if (!response.ok) {
    console.error("Gemini API error:", data)
    throw new Error("Gemini request failed")
  }

  const answer = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim()

  if (!answer) {
    throw new Error("Gemini returned an empty response")
  }

  const updatedHistory = [
    ...history,
    { role: "user", parts: [{ text: userText }] },
    { role: "model", parts: [{ text: answer }] },
  ].slice(-12)

  conversations.set(chatId, updatedHistory)

  return answer
}

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply(
      `سلام ${ctx.from?.first_name || "دوست من"} 🌱

من دستیار هوشمند تحصیلی تو هستم.

می‌تونم در یادگیری درس‌ها، برنامه‌ریزی امتحانات،
تمرین و آزمون‌گیری کمکت کنم.

هر سؤالی داری برام بنویس.`
    )
  )

  bot.command("help", (ctx) =>
    ctx.reply(
      "دستورها:\n/start شروع ربات\n/help راهنما\n/ping آزمایش اتصال\n/id نمایش شناسه\n\nبرای صحبت با هوش مصنوعی، پیام خودت را بنویس."
    )
  )

  bot.command("ping", (ctx) => ctx.reply("ربات فعاله ✅"))

  bot.command("id", (ctx) =>
    ctx.reply(`Chat ID: ${ctx.chat.id}\nUser ID: ${ctx.from?.id}`)
  )

  bot.callbackQuery("ping", (ctx) =>
    ctx.answerCallbackQuery({ text: "ربات فعاله!" })
  )

  bot.on("message:text", async (ctx) => {
    const userText = ctx.message.text

    await ctx.replyWithChatAction("typing")

    try {
      const answer = await askGemini(ctx.chat.id, userText)

      for (let i = 0; i < answer.length; i += 3900) {
        await ctx.reply(answer.slice(i, i + 3900))
      }
    } catch (error) {
      console.error("[Gemini]", error)
      await ctx.reply(
        "فعلاً در ارتباط با هوش مصنوعی مشکلی پیش اومده. کمی بعد دوباره امتحان کن."
      )
    }
  })
}
