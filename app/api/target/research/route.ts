import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

interface TavilyBody {
  target: string;
}

// Tavily search API: https://docs.tavily.com/welcome
// POST https://api.tavily.com/search
export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "TAVILY_API_KEY missing. Use the hackathon code TVLY-HBFB4VJ0 or sign up at tavily.com",
        },
        { status: 500 },
      );
    }

    const body = (await req.json()) as TavilyBody;
    const { target } = body;
    if (!target?.trim()) {
      return NextResponse.json({ error: "target required" }, { status: 400 });
    }

    const query = `${target} — company products, partnerships, what they value in hackathon projects, key technologies`;

    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        search_depth: "advanced",
        include_answer: true,
        max_results: 5,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Tavily ${res.status}: ${errText.slice(0, 400)}` },
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      answer?: string;
      results?: Array<{
        title: string;
        content: string;
        url: string;
      }>;
    };

    const answer = data.answer ?? "";
    const sources = (data.results ?? [])
      .map((r) => `• ${r.title}\n  ${r.url}\n  ${r.content.slice(0, 200)}`)
      .join("\n\n");

    const context = [
      `Target: ${target}`,
      answer ? `\nSummary:\n${answer}` : "",
      sources ? `\nSources:\n${sources}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return NextResponse.json({ context, raw: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[target/research]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
