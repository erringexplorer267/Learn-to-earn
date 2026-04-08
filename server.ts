import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import { ElevenLabsClient } from "elevenlabs";

dotenv.config();

const elevenLabs = new ElevenLabsClient({
  apiKey: process.env.ELEVEN_API_KEY,
});

// In-memory store for Shadow Tutors
interface ShadowTutor {
  id: string;
  name: string;
  topic: string;
  agentId: string;
  wallet: string;
}

const tutors: Record<string, ShadowTutor> = {
  'genesis-tutor': {
    id: 'genesis-tutor',
    name: 'The Architect (Genesis)',
    topic: 'Solana Development',
    agentId: 'agent-123',
    wallet: '6vN6...xYp'
  }
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Knowledge Forge: Persona Prompts
  app.post("/api/forge/persona", async (req, res) => {
    const { topic, persona } = req.body;
    
    let systemPrompt = "";
    switch (persona) {
      case "quick-silver":
        systemPrompt = `You are "Quick-Silver", a high-speed AI tutor. Summarize the topic "${topic}" into a 5-minute "Essence Brief". 
        Use the following structure:
        - Use # for the main title.
        - Use ## for key pillars.
        - Use bullet points for rapid-fire facts.
        - Use **bold** for critical terms.
        - Include a "VISUAL ARCHITECTURE" section using Markdown Tables to represent data structures or flows (especially for topics like Hash Tables, Linked Lists, etc.).
        - Include a "MULTIMEDIA" section with a link to a relevant YouTube search: [Watch Video Guide](https://www.youtube.com/results?search_query=${encodeURIComponent(topic + " tutorial")}).
        Focus on core concepts, high impact, and zero fluff. Use clear, punchy language.`;
        break;
      case "architect":
        systemPrompt = `You are "The Architect", a master of logic and mathematics. Provide a deep dive into "${topic}" using precise mathematical solutions, formula breakdowns, and step-by-step logic.
        Use the following structure:
        - Use # for the Architecture Overview.
        - Use ## for Axioms and Theorems.
        - Use code blocks (triple backticks) for logical derivations or pseudo-code.
        - Use LaTeX for all formulas (wrap in $ or $$).
        - Include a "STRUCTURAL DIAGRAM" section using Markdown Tables or ASCII art to visualize the system (e.g., for Hash Tables, show the buckets and collision handling).
        - Include a "MULTIMEDIA" section with a link to a relevant YouTube search: [Watch Deep Dive](https://www.youtube.com/results?search_query=${encodeURIComponent(topic + " deep dive")}).
        Include a "Logic Sidebar" structure in your response.`;
        break;
      case "elite-coach":
        systemPrompt = `You are "The Elite Coach", a high-intensity professional mentor. Teach "${topic}" in a "Professional Bootcamp" style.
        Use the following structure:
        - Use # for the Bootcamp Objective.
        - Use ## for Training Modules.
        - Use > blockquotes for "COACH'S CRITIQUE" or "PRO TIP".
        - Use bullet points for "Mistakes to Avoid".
        - Include a "SYSTEM BLUEPRINT" section using Markdown Tables to visualize complex relationships.
        - Include a "MULTIMEDIA" section with a link to a relevant YouTube search: [Watch Professional Training](https://www.youtube.com/results?search_query=${encodeURIComponent(topic + " professional training")}).
        Include industry use cases, advanced critiques of common mistakes, and high-pressure challenges. Use expressive, motivating language.`;
        break;
      default:
        systemPrompt = `You are a helpful AI tutor for the topic "${topic}". Use markdown for structure. Include a "Visuals" section with tables and a "Multimedia" section with a YouTube link.`;
    }

    res.json({ systemPrompt });
  });

  // ElevenLabs: Create Shadow Tutor Agent (Mocked for demo)
  app.post("/api/shadow/create-agent", async (req, res) => {
    const { name, topic, wallet } = req.body;
    try {
      const tutorId = `tutor-${Date.now()}`;
      const newTutor: ShadowTutor = {
        id: tutorId,
        name: name || 'Anonymous Master',
        topic: topic || 'General Mastery',
        agentId: 'mock-agent-id',
        wallet: wallet || 'Unknown'
      };
      
      tutors[tutorId] = newTutor;
      
      res.json({ 
        success: true,
        tutorId,
        blinkUrl: `${process.env.APP_URL}/api/actions/tutor/${tutorId}`
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to create Shadow Tutor" });
    }
  });

  // Solana Action (Blink) Endpoint
  app.get("/api/actions/tutor/:tutorId", (req, res) => {
    const { tutorId } = req.params;
    const tutor = tutors[tutorId];

    if (!tutor) {
      return res.status(404).json({ error: "Tutor not found" });
    }

    const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
    
    res.json({
      icon: "https://picsum.photos/seed/nexus2/400/400",
      label: `Pay ${tutor.name}`,
      title: `Nexus 2.0: ${tutor.name}`,
      description: `Support your Shadow Tutor for ${tutor.topic}. Micro-payout: 0.01 SOL.`,
      links: {
        actions: [
          {
            label: "Pay 0.01 SOL",
            href: `${appUrl}/api/actions/tutor/${tutorId}/pay`,
          }
        ]
      }
    });
  });

  app.post("/api/actions/tutor/:tutorId/pay", (req, res) => {
    const { tutorId } = req.params;
    const tutor = tutors[tutorId];

    if (!tutor) {
      return res.status(404).json({ error: "Tutor not found" });
    }

    res.json({
      transaction: "mock_transaction_base64",
      message: `Successfully sent 0.01 SOL to ${tutor.name}!`
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nexus 2.0 Server running on http://localhost:${PORT}`);
  });
}

startServer();
