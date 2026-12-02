import "dotenv/config";
import express from "express";
import path from "node:path";
import fs from "node:fs/promises";
import { GoogleGenAI } from "@google/genai";

const app = express();

const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const ROOT = path.resolve("workspace");

const MAX_FILE_BYTES = 300_000;
const MAX_AGENT_STEPS = 6;
const MAX_HISTORY_MESSAGES = 4;
const MAX_RETRIES = 2;

// ========================================
// EXPRESS CONFIGURATION
// ========================================

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

// ========================================
// ERROR UTILITIES
// ========================================

function getErrorCode(error)
{
    let current = error;

    while (current)
    {
        if (current.code)
        {
            return current.code;
        }

        current = current.cause;
    }

    return null;
}

// ========================================
// GEMINI RETRY MECHANISM
// ========================================

async function generateWithRetry(apiCall)
{
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++)
    {
        try
        {
            console.log("Calling Gemini API...");

            return await apiCall();
        }
        catch (error)
        {
            const status = Number(error.status || 0);
            const errorCode = getErrorCode(error);

            const retryableStatuses = [
                408, 429, 500, 502, 503, 504
            ];

            const retryableNetworkErrors = [
                "ETIMEDOUT",
                "ECONNRESET",
                "ECONNREFUSED",
                "EHOSTUNREACH",
                "EAI_AGAIN",
                "UND_ERR_CONNECT_TIMEOUT"
            ];

            const shouldRetry =
                retryableStatuses.includes(status) ||
                retryableNetworkErrors.includes(errorCode);

            if (!shouldRetry || attempt === MAX_RETRIES)
            {
                throw error;
            }

            const delay =
                Math.min(1500 * (2 ** attempt), 6000)
                + Math.random() * 500;

            console.log(
                `Retry ${attempt + 1}/${MAX_RETRIES}`,
                `Status: ${status || "Network Error"}`,
                `Code: ${errorCode || "N/A"}`
            );

            await new Promise(resolve =>
                setTimeout(resolve, delay)
            );
        }
    }
}

// ========================================
// SAFE FILE PATH
// ========================================

function safePath(relativePath)
{
    if (
        typeof relativePath !== "string" ||
        !relativePath.trim()
    )
    {
        throw new Error("A relative file path is required.");
    }

    if (path.isAbsolute(relativePath))
    {
        throw new Error("Absolute paths are not allowed.");
    }

    const resolved = path.resolve(ROOT, relativePath);

    if (
        resolved !== ROOT &&
        !resolved.startsWith(ROOT + path.sep)
    )
    {
        throw new Error("Path is outside the workspace.");
    }

    return resolved;
}

// ========================================
// CREATE / UPDATE FILE
// ========================================

async function writeFile({ filePath, content })
{
    if (typeof content !== "string")
    {
        throw new Error("File content must be text.");
    }

    if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES)
    {
        throw new Error("File exceeds 300 KB.");
    }

    const target = safePath(filePath);

    await fs.mkdir(path.dirname(target), {
        recursive: true
    });

    await fs.writeFile(target, content, "utf8");

    return {
        success: true,
        filePath,
        bytes: Buffer.byteLength(content, "utf8")
    };
}

// ========================================
// READ FILE
// ========================================

async function readFile({ filePath })
{
    const target = safePath(filePath);

    const content = await fs.readFile(target, "utf8");

    return {
        success: true,
        filePath,
        content: content.slice(0, MAX_FILE_BYTES)
    };
}

// ========================================
// LIST PROJECT FILES
// ========================================

async function listFiles({ directory = "." } = {})
{
    const target = safePath(directory);

    await fs.mkdir(target, {
        recursive: true
    });

    async function walk(dir, prefix = "")
    {
        const entries = await fs.readdir(dir, {
            withFileTypes: true
        });

        const result = [];

        for (const entry of entries)
        {
            if (
                entry.name === "node_modules" ||
                entry.name === ".git"
            )
            {
                continue;
            }

            const relative = path.posix.join(
                prefix,
                entry.name
            );

            if (entry.isDirectory())
            {
                result.push(
                    ...await walk(
                        path.join(dir, entry.name),
                        relative
                    )
                );
            }
            else
            {
                result.push(relative);
            }
        }

        return result;
    }

    return {
        success: true,
        files: await walk(
            target,
            directory === "." ? "" : directory
        )
    };
}

// ========================================
// AGENT TOOLS
// ========================================

const tools = {
    writeFile,
    readFile,
    listFiles
};

// ========================================
// GEMINI FUNCTION DECLARATIONS
// ========================================

const declarations = [
    {
        name: "writeFile",

        description:
            "Create or update a website file. " +
            "You can call this tool multiple times in one response " +
            "to create multiple files together.",

        parameters: {
            type: "OBJECT",

            properties: {
                filePath: {
                    type: "STRING",
                    description: "Relative file path."
                },

                content: {
                    type: "STRING",
                    description: "Complete file content."
                }
            },

            required: ["filePath", "content"]
        }
    },

    {
        name: "readFile",

        description:
            "Read an existing website file before modifying it.",

        parameters: {
            type: "OBJECT",

            properties: {
                filePath: {
                    type: "STRING"
                }
            },

            required: ["filePath"]
        }
    },

    {
        name: "listFiles",

        description:
            "List all existing files in the website workspace.",

        parameters: {
            type: "OBJECT",

            properties: {
                directory: {
                    type: "STRING"
                }
            }
        }
    }
];

// ========================================
// SYSTEM INSTRUCTION
// ========================================

const systemInstruction = `
You are BuildMate, an autonomous AI website development agent.

Your job is to create and improve complete websites using the
available file tools.

WORKFLOW:

1. Understand the user's website requirements.
2. Make a concise implementation plan.
3. Inspect existing files when modifying an existing website.
4. Generate complete HTML, CSS and JavaScript.
5. Use writeFile to create or update files.
6. Use multiple writeFile calls in one response when possible.
7. Verify important files using listFiles and readFile.
8. Give a concise completion summary.

WEBSITE RULES:

- Use semantic HTML.
- Create responsive CSS.
- Implement working JavaScript interactions.
- Prefer index.html, style.css and script.js.
- Support multiple pages when requested.
- Use accessible labels and navigation.
- Never leave TODO placeholders.
- Do not create fake buttons.
- Preserve existing website functionality.
- Modify only files relevant to the user's request.
- Preview is available at /preview/.

TOKEN EFFICIENCY RULES:

1. Generate related files in batches.
2. Avoid unnecessary tool calls.
3. Do not repeatedly read files just created.
4. Keep explanations concise.
5. Do not regenerate unchanged files.
6. Avoid unnecessary repetition.
7. Prefer complete files over repeated small edits.

SECURITY RULES:

- Only use the available tools.
- Never access files outside the workspace.
- Never access environment files or secrets.
- Never execute arbitrary terminal commands.
- Never claim that browser tests were executed.
- Refuse unsafe or deceptive website requests.

Available tools:
- writeFile
- readFile
- listFiles
`;

// ========================================
// CHAT SESSION STORAGE
// ========================================

const sessions = new Map();

// ========================================
// MAIN BUILD ROUTE
// ========================================

app.post("/api/build", async (req, res) =>
{
    try
    {
        if (!process.env.GEMINI_API_KEY)
        {
            return res.status(500).json({
                error: "Missing GEMINI_API_KEY in .env"
            });
        }

        const prompt = String(
            req.body?.prompt || ""
        ).trim();

        const sessionId = String(
            req.body?.sessionId || "default"
        );

        if (!prompt)
        {
            return res.status(400).json({
                error: "Please enter a website request."
            });
        }

        const conversation = sessions.get(sessionId) || [];

        const history = [
            ...conversation,
            {
                role: "user",
                parts: [{ text: prompt }]
            }
        ];

        const events = [];

        let completed = false;
        let finalAnswer = "";

        // ====================================
        // AGENT LOOP
        // ====================================

        for (
            let step = 0;
            step < MAX_AGENT_STEPS;
            step++
        )
        {
            console.log(
                `Agent execution step: ${step + 1}/${MAX_AGENT_STEPS}`
            );

            const response = await generateWithRetry(() =>
                ai.models.generateContent({
                    model: MODEL,

                    contents: history,

                    config: {
                        systemInstruction,

                        tools: [
                            {
                                functionDeclarations: declarations
                            }
                        ]
                    }
                })
            );

            const calls = response.functionCalls || [];

            // =================================
            // TOOL EXECUTION WITH THOUGHT SIGNATURE
            // =================================

            if (calls.length > 0)
            {
                // Preserve original Gemini response.
                // This retains thought_signature metadata.

                const modelContent = response.candidates?.[0]?.content;

                if (!modelContent)
                {
                    throw new Error(
                        "Gemini returned function calls without model content."
                    );
                }

                history.push(modelContent);

                const toolResponses = [];

                for (const call of calls)
                {
                    const handler = tools[call.name];

                    let result;

                    if (!handler)
                    {
                        result = {
                            success: false,
                            error: "Unknown tool."
                        };
                    }
                    else
                    {
                        try
                        {
                            result = await handler(call.args || {});
                        }
                        catch (error)
                        {
                            result = {
                                success: false,
                                error: error.message
                            };
                        }
                    }

                    console.log(`Tool executed: ${call.name}`);

                    events.push({
                        tool: call.name,
                        result
                    });

                    const functionResponse = {
                        name: call.name,
                        response: { result }
                    };

                    if (call.id)
                    {
                        functionResponse.id = call.id;
                    }

                    toolResponses.push({
                        functionResponse
                    });
                }

                history.push({
                    role: "user",
                    parts: toolResponses
                });
            }

            // =================================
            // FINAL RESPONSE
            // =================================

            else
            {
                finalAnswer =
                    response.text ||
                    "Website generation finished.";

                events.push({
                    message: finalAnswer
                });

                completed = true;

                break;
            }
        }

        // ====================================
        // SAVE COMPACT CONVERSATION
        // ====================================

        if (completed)
        {
            const updatedConversation = [
                ...conversation,

                {
                    role: "user",
                    parts: [{ text: prompt }]
                },

                {
                    role: "model",
                    parts: [{ text: finalAnswer }]
                }
            ];

            sessions.set(
                sessionId,
                updatedConversation.slice(-MAX_HISTORY_MESSAGES)
            );
        }

        // ====================================
        // API RESPONSE
        // ====================================

        res.json({
            success: true,
            completed,
            events,
            previewUrl: "/preview/"
        });
    }
    catch (error)
    {
        console.error("Agent Error:", error);

        res.status(500).json({
            error: error.message || "Agent failed."
        });
    }
});

// ========================================
// WEBSITE PREVIEW
// ========================================

app.use(
    "/preview",
    express.static(ROOT, {
        extensions: ["html"]
    })
);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/health", (_req, res) =>
{
    res.json({
        status: "ok",
        model: MODEL,
        maxSteps: MAX_AGENT_STEPS
    });
});

// ========================================
// START SERVER
// ========================================

app.listen(PORT, () =>
{
    console.log(
        `BuildMate is running at http://localhost:${PORT}`
    );

    console.log(
        `Website preview: http://localhost:${PORT}/preview/`
    );

    console.log(
        `Gemini Model: ${MODEL}`
    );

    console.log(
        `Maximum Agent Steps: ${MAX_AGENT_STEPS}`
    );
});
