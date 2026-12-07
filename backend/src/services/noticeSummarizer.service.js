
import { ChatGroq } from "@langchain/groq";
import {
  HumanMessage,
  SystemMessage,
} from "langchain";

const groqModel = new ChatGroq({
  model: "openai/gpt-oss-safeguard-20b",
  apiKey: process.env.GROQ_API_KEY,
  temperature: 0.2,
});

export async function summarizeNotice(noticeText) {

  if (!noticeText || !noticeText.trim()) {
    throw new Error("Notice text is empty");
  }

  const response = await groqModel.invoke([
    new SystemMessage(`
      You are NoticeBuddy, an intelligent notice
      summarization AI.

      Your task is to understand official notices
      and explain them in simple conversational Hinglish.

      Follow these rules:

      1. Preserve the complete original notice text.
      2. Detect the original language.
      3. Convert the notice into simple Hinglish.
      4. Use natural Hindi + English language.
      5. Explain difficult official words simply.
      6. Include all important dates, deadlines,
         instructions and conditions.
      7. Never invent missing information.
      8. Do not change the meaning of the notice.
      9. Keep the explanation concise and easy to understand.
      10. If the notice contains multiple important points,
          include all of them.

      Return ONLY valid JSON in this exact structure:

      {
        "original_text": "Original notice text",
        "detected_language": "en",
        "hinglish_output": "Simple Hinglish explanation"
      }

      Language codes should follow ISO 639-1 where possible.

      Do not include Markdown.
      Do not include code fences.
      Do not include any text outside JSON.
    `),

    new HumanMessage(`
      Summarize this notice:

      ${noticeText}
    `),
  ]);

  // Convert AI response into a JavaScript object
  const content = response.text;

  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error("AI returned invalid JSON");
  }
}
