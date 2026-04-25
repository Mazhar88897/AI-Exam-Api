import { NextResponse } from "next/server";
import OpenAI from "openai";

type EvaluationResult = {
  shortComing: string;
  rating: number;
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const body = await request.json();
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    const idealAnswer =
      typeof body?.idealAnswer === "string" ? body.idealAnswer.trim() : "";
    const myAnswer = typeof body?.myAnswer === "string" ? body.myAnswer.trim() : "";

    if (!question || !idealAnswer || !myAnswer) {
      return NextResponse.json(
        {
          error:
            "Invalid request body. Required fields: question, idealAnswer, myAnswer.",
        },
        { status: 400 },
      );
    }

    const prompt = [
      `Question: ${question}`,
      "",
      `Ideal Answer: ${idealAnswer}`,
      "",
      `My Answer: ${myAnswer}`,
      "",
      "Return ONLY valid JSON with keys:",
      '- "shortComing": string',
      '- "rating": integer from 0 to 10',
    ].join("\n");

    const client = new OpenAI({ apiKey });

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a strict but fair evaluator. Compare my answer against the ideal answer. Be constructive and concise.",
        },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as Partial<EvaluationResult>;

    const shortComing =
      typeof parsed.shortComing === "string" && parsed.shortComing.trim().length > 0
        ? parsed.shortComing.trim()
        : "No shortcomings provided.";

    const ratingNumber =
      typeof parsed.rating === "number"
        ? parsed.rating
        : Number.parseInt(String(parsed.rating ?? "0"), 10);

    const rating = Number.isFinite(ratingNumber)
      ? Math.max(0, Math.min(10, Math.round(ratingNumber)))
      : 0;

    return NextResponse.json({ shortComing, rating });
  } catch (error) {
    console.error("Evaluation API error:", error);
    return NextResponse.json(
      { error: "Failed to evaluate answer." },
      { status: 500 },
    );
  }
}
