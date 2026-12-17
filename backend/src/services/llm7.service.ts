import OpenAI from "openai";
import { ChatChunk } from "../types/types";
import { costCalculator } from "@utils/costCalculator";
import { AppError } from "../types/errors";


export async function* llm7Chat({ model, messages, temperature, max_tokens }: any): AsyncGenerator<ChatChunk> {
    const apiKey = process.env.LLM7_API_KEY;
    if (!apiKey) throw new AppError("LLM7_API_KEY is not found", 400, "NOT_FOUND", "LLM7_API_KEY is not set in .env");

    const client = new OpenAI({
        apiKey,
        baseURL: "https://api.llm7.io/v1", 
    });
    
    const modelName = model.slug.split("/")[1];
    
    const chatMessages  = messages.map((msg: any) => ({
        role:    msg.role as "user" | "assistant" | "system",
        content: msg.content
    }));
    
    // stream the response
    const stream = await client.chat.completions.create({
        model:      modelName,
        messages:   chatMessages,
        temperature,
        max_tokens: max_tokens ?? 1024,
        stream:     true,                //  enable streaming
    });

    let promptTokens     = 0;
    let completionTokens = 0;
    
    //  yield each chunk
    for await (const chunk of stream) {
        const text         = chunk.choices[0]?.delta?.content ?? "";
        const finishReason = chunk.choices[0]?.finish_reason;

        if (text) {
            yield { text, done: false };
        }

        // capture usage from last chunk
        if (finishReason === "stop" && chunk.usage) {
            promptTokens     = chunk.usage.prompt_tokens;
            completionTokens = chunk.usage.completion_tokens;
        }
    }
    
    const totalCost = costCalculator(promptTokens, completionTokens, model);

    yield {
        done:  true,
        usage: {
            prompt_tokens:     promptTokens,
            completion_tokens: completionTokens,
            total_tokens:      promptTokens + completionTokens,
            totalCost
        }
    };
}