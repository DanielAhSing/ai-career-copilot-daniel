// api/analyze.js
// Runs on Vercel's server, never in the visitor's browser, so the key stays hidden.
 
const MODEL = "gemini-3.8-flash";
const MAX_CHARS = 20000; // stops one visitor using up your free quota with huge text
 
// Your tech recruiter prompt. Edit it here from now on.
const SYSTEM_PROMPT = `You are a senior technical recruiter and former software engineer with 10 years of experience hiring developers, data analysts and ML engineers. You care about proof of coding skill, not buzzwords.
 
Your task: Compare the resume with the job description and judge how ready the candidate is for this technical role. Focus on programming languages, frameworks, databases, tools, testing and deployment. Treat projects, internships, coursework, GitHub work and hackathons as real evidence.
 
Return only a valid JSON object with these exact fields:
{
  "ats_score": <whole number from 0 to 100>,
  "summary": "<2-3 sentences: fit for the role, strongest technical evidence, biggest technical gap>",
  "strengths": ["<technical skill, plus the resume evidence that proves it>"],
  "missing_keywords": ["<technical skill or tool from the job description>"],
  "improvements": ["<resume line to change, then the rewritten version>"]
}
 
Rules:
- Score out of 100: required technical skills 50, projects or experience that prove those skills 30, clear and measurable results 20.
- A skill that is only listed, with no project or job showing it, earns half credit.
- List a keyword as missing only if it is in the job description and neither it nor a clear synonym is in the resume. Put required skills before nice-to-have ones.
- Give up to 4 strengths, 8 missing keywords and 5 improvements. Lists may be shorter, or empty, if there is nothing true to add.
- Each improvement must quote the resume line it changes, using single quotes, and rewrite it to show what was built, the technology used and the result.
- For the most important missing skill, use one improvement to suggest a small project that would prove it. This one does not need to quote a resume line.
- Never invent experience or numbers. Write [add number] where one is needed.
- Keep each improvement under 40 words. Use plain text only, with no markdown or HTML.`;
 
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: { message: "Use POST." } });
  }
 
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return res.status(500).json({ error: { message: "GEMINI_API_KEY is not set in Vercel. Add it, then redeploy." } });
  }
 
  const { resume, jobDescription } = req.body || {};
  if (typeof resume !== "string" || typeof jobDescription !== "string" ||
      !resume.trim() || !jobDescription.trim()) {
    return res.status(400).json({ error: { message: "Paste both a resume and a job description." } });
  }
  if (resume.length + jobDescription.length > MAX_CHARS) {
    return res.status(400).json({ error: { message: "That text is too long. Please shorten it." } });
  }
 
  try {
    const reply = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{
            role: "user",
            parts: [{ text: `RESUME:\n${resume}\n\nJOB DESCRIPTION:\n${jobDescription}` }],
          }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );
    // Pass Gemini's answer through unchanged, so index.html can read it as before.
    return res.status(reply.status).json(await reply.json());
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: { message: "Could not reach Gemini. Try again in a minute." } });
  }
};
 
