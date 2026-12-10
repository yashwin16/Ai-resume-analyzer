import { Injectable, Logger } from '@nestjs/common';
import pdfParse from 'pdf-parse';

export interface FeedbackTip {
  type: 'good' | 'improve';
  tip: string;
  explanation?: string;
}

export interface Feedback {
  overallScore: number;
  ATS: {
    score: number;
    tips: { type: 'good' | 'improve'; tip: string }[];
  };
  toneAndStyle: {
    score: number;
    tips: { type: 'good' | 'improve'; tip: string; explanation: string }[];
  };
  content: {
    score: number;
    tips: { type: 'good' | 'improve'; tip: string; explanation: string }[];
  };
  structure: {
    score: number;
    tips: { type: 'good' | 'improve'; tip: string; explanation: string }[];
  };
  skills: {
    score: number;
    tips: { type: 'good' | 'improve'; tip: string; explanation: string }[];
  };
}

@Injectable()
export class AnalyzerService {
  private readonly logger = new Logger(AnalyzerService.name);

  async extractPdfText(buffer: Buffer): Promise<string> {
    try {
      const parsed = await pdfParse(buffer);
      const cleaned = (parsed.text || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      this.logger.log(`Extracted ${cleaned.length} chars from PDF`);
      return cleaned;
    } catch (error) {
      this.logger.warn(`Failed to extract PDF text: ${String(error)}`);
      return '';
    }
  }

  async analyzeResume(params: {
    resumeText: string;
    jobTitle: string;
    jobDescription: string;
    pdfBuffer?: Buffer;
    imageBuffer?: Buffer;
  }): Promise<Feedback> {
    const { resumeText, jobTitle, jobDescription, pdfBuffer, imageBuffer } =
      params;
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const openAiKey = process.env.OPENAI_API_KEY?.trim();

    if (geminiKey && openAiKey) {
      const [geminiFeedback, openAiFeedback] = await Promise.all([
        this.tryGeminiAnalysis(
          resumeText,
          jobTitle,
          jobDescription,
          geminiKey,
          pdfBuffer,
        ),
        this.tryOpenAiAnalysis(
          resumeText,
          jobTitle,
          jobDescription,
          openAiKey,
          imageBuffer,
        ),
      ]);

      if (geminiFeedback && openAiFeedback) {
        this.logger.log(
          'Analyzed resume using Dual-AI Ensemble (Gemini + OpenAI)',
        );
        return this.mergeFeedbacks(geminiFeedback, openAiFeedback);
      }
      if (geminiFeedback) {
        this.logger.log('Analyzed resume using Gemini (OpenAI unavailable)');
        return this.normalizeFeedback(geminiFeedback);
      }
      if (openAiFeedback) {
        this.logger.log('Analyzed resume using OpenAI (Gemini unavailable)');
        return this.normalizeFeedback(openAiFeedback);
      }
    } else if (geminiKey) {
      const geminiFeedback = await this.tryGeminiAnalysis(
        resumeText,
        jobTitle,
        jobDescription,
        geminiKey,
        pdfBuffer,
      );
      if (geminiFeedback) {
        this.logger.log('Analyzed resume using Gemini');
        return this.normalizeFeedback(geminiFeedback);
      }
    } else if (openAiKey) {
      const openAiFeedback = await this.tryOpenAiAnalysis(
        resumeText,
        jobTitle,
        jobDescription,
        openAiKey,
        imageBuffer,
      );
      if (openAiFeedback) {
        this.logger.log('Analyzed resume using OpenAI');
        return this.normalizeFeedback(openAiFeedback);
      }
    }

    this.logger.log('Analyzed resume using Local ATS fallback');
    return this.runLocalAtsAnalysis(resumeText, jobTitle, jobDescription);
  }

  private buildPrompt(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
  ): string {
    return `You are a strict, expert ATS (Applicant Tracking System) evaluator and senior technical recruiter.
Carefully read the attached resume (both the document/image if provided and the extracted text below) and evaluate it against the target role and job description.

Evaluation rules:
1. Be accurate, honest, and evidence-based. Do NOT give generic or inflated scores.
   - Poorly structured, sparse, or off-target resume: 25-54
   - Average resume with some relevant skills but missing metrics or keywords: 55-74
   - Strong, well-structured resume with quantified achievements and good job match: 75-92
2. ATS score (0-100): Evaluate contact info, clean single/parsable structure, standard section headings, and exact keyword match with the job title & job description.
3. Content score (0-100): Evaluate quantified impact (%, $, user counts, latency), project/work depth, and relevance to the target role.
4. Tone & Style score (0-100): Evaluate strong action verbs, concise bullet points, grammar, and professional clarity.
5. Structure score (0-100): Evaluate section order, scannability, formatting consistency, and length.
6. Skills score (0-100): Evaluate technical/domain skill coverage vs the job description and highlight specific missing keywords.
7. Reference ACTUAL skills, company names, projects, and missing keywords from this resume in your 3-4 tips per category.

Target Job Title: ${jobTitle || 'Not specified'}
Target Job Description: ${jobDescription || 'Not specified'}

Extracted Resume Text:
"""
${(resumeText || '[No selectable text extracted — rely on the attached PDF/image]').slice(0, 14000)}
"""

Return ONLY a valid JSON object matching this exact schema (no markdown, no backticks):
{
  "overallScore": number,
  "ATS": { "score": number, "tips": [{ "type": "good" | "improve", "tip": string }] },
  "toneAndStyle": { "score": number, "tips": [{ "type": "good" | "improve", "tip": string, "explanation": string }] },
  "content": { "score": number, "tips": [{ "type": "good" | "improve", "tip": string, "explanation": string }] },
  "structure": { "score": number, "tips": [{ "type": "good" | "improve", "tip": string, "explanation": string }] },
  "skills": { "score": number, "tips": [{ "type": "good" | "improve", "tip": string, "explanation": string }] }
}`;
  }

  private clampScore(value: number): number {
    if (!Number.isFinite(value)) return 50;
    return Math.min(100, Math.max(0, Math.round(value)));
  }

  private normalizeFeedback(fb: Feedback): Feedback {
    const ats = this.clampScore(fb.ATS.score);
    const tone = this.clampScore(fb.toneAndStyle.score);
    const content = this.clampScore(fb.content.score);
    const structure = this.clampScore(fb.structure.score);
    const skills = this.clampScore(fb.skills.score);
    const overallScore = this.clampScore(
      ats * 0.25 + content * 0.25 + skills * 0.2 + structure * 0.15 + tone * 0.15,
    );

    return {
      overallScore,
      ATS: { score: ats, tips: (fb.ATS.tips || []).slice(0, 4) },
      toneAndStyle: {
        score: tone,
        tips: (fb.toneAndStyle.tips || []).slice(0, 4),
      },
      content: { score: content, tips: (fb.content.tips || []).slice(0, 4) },
      structure: {
        score: structure,
        tips: (fb.structure.tips || []).slice(0, 4),
      },
      skills: { score: skills, tips: (fb.skills.tips || []).slice(0, 4) },
    };
  }

  private mergeTips<T extends { tip: string }>(a: T[] = [], b: T[] = []): T[] {
    const seen = new Set<string>();
    const merged: T[] = [];
    const maxLen = Math.max(a.length, b.length);

    for (let i = 0; i < maxLen; i++) {
      for (const list of [a, b]) {
        const item = list[i];
        if (!item || !item.tip) continue;
        const key = item.tip.trim().toLowerCase().slice(0, 48);
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
        if (merged.length >= 4) return merged;
      }
    }
    return merged;
  }

  private mergeFeedbacks(a: Feedback, b: Feedback): Feedback {
    const ats = this.clampScore((a.ATS.score + b.ATS.score) / 2);
    const tone = this.clampScore(
      (a.toneAndStyle.score + b.toneAndStyle.score) / 2,
    );
    const content = this.clampScore((a.content.score + b.content.score) / 2);
    const structure = this.clampScore(
      (a.structure.score + b.structure.score) / 2,
    );
    const skills = this.clampScore((a.skills.score + b.skills.score) / 2);

    const overallScore = this.clampScore(
      ats * 0.25 +
        content * 0.25 +
        skills * 0.2 +
        structure * 0.15 +
        tone * 0.15,
    );

    return {
      overallScore,
      ATS: {
        score: ats,
        tips: this.mergeTips(a.ATS.tips, b.ATS.tips),
      },
      toneAndStyle: {
        score: tone,
        tips: this.mergeTips(a.toneAndStyle.tips, b.toneAndStyle.tips),
      },
      content: {
        score: content,
        tips: this.mergeTips(a.content.tips, b.content.tips),
      },
      structure: {
        score: structure,
        tips: this.mergeTips(a.structure.tips, b.structure.tips),
      },
      skills: {
        score: skills,
        tips: this.mergeTips(a.skills.tips, b.skills.tips),
      },
    };
  }

  private async tryGeminiAnalysis(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
    apiKey: string,
    pdfBuffer?: Buffer,
  ): Promise<Feedback | null> {
    const models = [
      'gemini-flash-latest',
      'gemini-3-flash-preview',
      'gemini-3.1-flash-lite-preview',
    ];
    const parts: Record<string, unknown>[] = [];

    if (pdfBuffer && pdfBuffer.length > 0 && pdfBuffer.length <= 15 * 1024 * 1024) {
      parts.push({
        inline_data: {
          mime_type: 'application/pdf',
          data: pdfBuffer.toString('base64'),
        },
      });
    }
    parts.push({
      text: this.buildPrompt(resumeText, jobTitle, jobDescription),
    });

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
              },
            }),
          },
        );
        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          this.logger.warn(`Gemini (${model}) HTTP ${response.status}: ${errText.slice(0, 200)}`);
          continue;
        }
        const data = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) continue;
        const parsed = this.parseFeedbackJson(raw);
        if (parsed) return parsed;
      } catch (error) {
        this.logger.warn(`Gemini (${model}) failed: ${String(error)}`);
      }
    }
    return null;
  }

  private async tryOpenAiAnalysis(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
    apiKey: string,
    imageBuffer?: Buffer,
  ): Promise<Feedback | null> {
    try {
      const contentParts: Record<string, unknown>[] = [
        {
          type: 'text',
          text: this.buildPrompt(resumeText, jobTitle, jobDescription),
        },
      ];

      if (imageBuffer && imageBuffer.length > 0 && imageBuffer.length <= 10 * 1024 * 1024) {
        contentParts.push({
          type: 'image_url',
          image_url: {
            url: `data:image/png;base64,${imageBuffer.toString('base64')}`,
            detail: 'high',
          },
        });
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: contentParts,
            },
          ],
        }),
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.logger.warn(`OpenAI HTTP ${response.status}: ${errText.slice(0, 200)}`);
        return null;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const raw = data.choices?.[0]?.message?.content;
      if (!raw) return null;
      return this.parseFeedbackJson(raw);
    } catch (error) {
      this.logger.warn(`OpenAI analysis failed: ${String(error)}`);
      return null;
    }
  }

  private parseFeedbackJson(raw: string): Feedback | null {
    try {
      const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as Feedback;
      if (
        typeof parsed.overallScore === 'number' &&
        parsed.ATS &&
        parsed.toneAndStyle &&
        parsed.content &&
        parsed.structure &&
        parsed.skills
      ) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private runLocalAtsAnalysis(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
  ): Feedback {
    const text = resumeText || '';
    const lower = text.toLowerCase();
    const words = text.split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
    const hasPhone = /(\+?\d[\d\s\-()]{7,}\d)/.test(text);
    const hasLinkedInOrGithub = /(linkedin\.com|github\.com|portfolio)/i.test(
      text,
    );

    const hasExperience = /(experience|employment|work history)/i.test(text);
    const hasEducation =
      /(education|university|bachelor|master|degree|b\.tech|b\.sc)/i.test(text);
    const hasSkillsSection =
      /(skills|technologies|tech stack|competencies)/i.test(text);
    const hasProjects = /(projects|achievements|certifications)/i.test(text);

    const metricMatches =
      text.match(
        /\b\d+(?:\.\d+)?%|\$\d+|\b\d+\+?\s*(users|clients|ms|x|hours|days|projects|engineers)\b/gi,
      ) || [];
    const actionVerbs = [
      'built',
      'designed',
      'developed',
      'implemented',
      'led',
      'managed',
      'optimized',
      'improved',
      'created',
      'architected',
      'delivered',
      'launched',
      'reduced',
      'increased',
      'automated',
      'spearheaded',
    ];
    const usedActionVerbs = actionVerbs.filter((v) => lower.includes(v));

    const stopWords = new Set([
      'and',
      'the',
      'for',
      'with',
      'that',
      'this',
      'from',
      'your',
      'will',
      'have',
      'are',
      'you',
      'our',
      'work',
      'role',
      'team',
      'using',
      'into',
      'experience',
      'years',
      'ability',
      'strong',
      'skills',
      'looking',
    ]);
    const targetWords = `${jobTitle} ${jobDescription}`
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));
    const uniqueKeywords = Array.from(new Set(targetWords)).slice(0, 25);
    const matchedKeywords = uniqueKeywords.filter((kw) => lower.includes(kw));
    const missingKeywords = uniqueKeywords.filter((kw) => !lower.includes(kw));
    const keywordRatio =
      uniqueKeywords.length > 0
        ? matchedKeywords.length / uniqueKeywords.length
        : 0.65;

    const atsScore = Math.min(
      98,
      Math.max(
        25,
        Math.round(
          (hasEmail ? 18 : 0) +
            (hasPhone ? 10 : 0) +
            (hasExperience ? 15 : 0) +
            (hasEducation ? 12 : 0) +
            (hasSkillsSection ? 15 : 0) +
            keywordRatio * 30,
        ),
      ),
    );

    const toneScore = Math.min(
      96,
      Math.max(
        35,
        Math.round(
          45 +
            Math.min(usedActionVerbs.length, 6) * 6 +
            (wordCount >= 250 && wordCount <= 950 ? 15 : 5),
        ),
      ),
    );

    const contentScore = Math.min(
      96,
      Math.max(
        30,
        Math.round(
          35 +
            Math.min(metricMatches.length, 5) * 8 +
            (hasProjects ? 10 : 0) +
            keywordRatio * 15,
        ),
      ),
    );

    const structureScore = Math.min(
      96,
      Math.max(
        35,
        Math.round(
          35 +
            (hasEmail ? 10 : 0) +
            (hasExperience ? 15 : 0) +
            (hasEducation ? 12 : 0) +
            (hasSkillsSection ? 12 : 0) +
            (wordCount >= 200 && wordCount <= 1100 ? 12 : 4),
        ),
      ),
    );

    const skillsScore = Math.min(
      96,
      Math.max(
        30,
        Math.round(
          (hasSkillsSection ? 35 : 15) +
            keywordRatio * 55 +
            (hasLinkedInOrGithub ? 6 : 0),
        ),
      ),
    );

    const overallScore = this.clampScore(
      atsScore * 0.25 +
        contentScore * 0.25 +
        skillsScore * 0.2 +
        structureScore * 0.15 +
        toneScore * 0.15,
    );

    const atsTips: { type: 'good' | 'improve'; tip: string }[] = [
      hasEmail && hasPhone
        ? {
            type: 'good',
            tip: 'Contact details (email and phone) are clearly detectable by ATS.',
          }
        : {
            type: 'improve',
            tip: 'Include both a professional email address and phone number at the top.',
          },
      hasExperience && hasEducation && hasSkillsSection
        ? {
            type: 'good',
            tip: 'Standard ATS section headings (Experience, Education, Skills) are present.',
          }
        : {
            type: 'improve',
            tip: 'Use clear standard headings like Experience, Education, and Skills for ATS parsing.',
          },
      uniqueKeywords.length > 0 &&
      matchedKeywords.length >= Math.ceil(uniqueKeywords.length * 0.4)
        ? {
            type: 'good',
            tip: `Strong keyword alignment (${matchedKeywords.length}/${uniqueKeywords.length} target terms matched).`,
          }
        : {
            type: 'improve',
            tip:
              missingKeywords.length > 0
                ? `Add relevant job keywords such as: ${missingKeywords.slice(0, 5).join(', ')}.`
                : 'Tailor your resume keywords more closely to the target job description.',
          },
    ];

    const toneTips: {
      type: 'good' | 'improve';
      tip: string;
      explanation: string;
    }[] = [
      usedActionVerbs.length >= 4
        ? {
            type: 'good',
            tip: 'Strong use of action verbs',
            explanation: `Your resume includes impactful verbs (${usedActionVerbs.slice(0, 5).join(', ')}), which makes accomplishments stand out.`,
          }
        : {
            type: 'improve',
            tip: 'Start bullet points with stronger action verbs',
            explanation:
              'Lead experience bullets with verbs like Built, Architected, Optimized, or Delivered instead of passive phrasing.',
          },
      {
        type: wordCount >= 250 && wordCount <= 950 ? 'good' : 'improve',
        tip:
          wordCount >= 250 && wordCount <= 950
            ? 'Concise, balanced length'
            : 'Adjust overall resume length',
        explanation:
          wordCount < 250
            ? `Only ~${wordCount} words were detected. Expand your experience and project descriptions with concrete outcomes.`
            : wordCount > 950
              ? `Detected ~${wordCount} words. Consider tightening older or repetitive bullets to keep the resume scannable.`
              : `Your resume has ~${wordCount} words, which fits comfortably in a recruiter-friendly 1–2 page range.`,
      },
      {
        type: hasLinkedInOrGithub ? 'good' : 'improve',
        tip: hasLinkedInOrGithub
          ? 'Professional profile links included'
          : 'Add LinkedIn or GitHub/Portfolio links',
        explanation: hasLinkedInOrGithub
          ? 'Including external profile links gives recruiters quick proof of your work.'
          : 'Adding a LinkedIn, GitHub, or portfolio URL increases credibility for technical and professional roles.',
      },
    ];

    const contentTips: {
      type: 'good' | 'improve';
      tip: string;
      explanation: string;
    }[] = [
      metricMatches.length >= 2
        ? {
            type: 'good',
            tip: 'Quantified achievements detected',
            explanation: `Found ${metricMatches.length} measurable metrics (e.g., ${metricMatches.slice(0, 3).join(', ')}), demonstrating concrete impact.`,
          }
        : {
            type: 'improve',
            tip: 'Quantify your impact with numbers',
            explanation:
              'Add percentages, revenue/cost figures, latency improvements, or user counts to show the scale of your work.',
          },
      hasProjects
        ? {
            type: 'good',
            tip: 'Projects or certifications highlighted',
            explanation:
              'Dedicated projects/achievements help differentiate your profile beyond standard job titles.',
          }
        : {
            type: 'improve',
            tip: 'Include key projects or measurable wins',
            explanation:
              'Adding 2–3 notable projects with tech stack and outcomes strengthens your content score.',
          },
      {
        type: wordCount > 80 ? 'good' : 'improve',
        tip:
          wordCount > 80
            ? 'Readable text layer extracted'
            : 'Low selectable text detected in PDF',
        explanation:
          wordCount > 80
            ? 'Your PDF contains clean selectable text, ensuring both recruiters and ATS parsers can read it accurately.'
            : 'Very little selectable text was found in the PDF. Avoid exporting resumes as flat scanned images.',
      },
    ];

    const structureTips: {
      type: 'good' | 'improve';
      tip: string;
      explanation: string;
    }[] = [
      {
        type: hasExperience ? 'good' : 'improve',
        tip: hasExperience
          ? 'Clear Experience section'
          : 'Missing clear Experience heading',
        explanation: hasExperience
          ? 'Your work history is organized under an identifiable Experience section.'
          : 'Add a clearly labeled Work Experience or Professional Experience section.',
      },
      {
        type: hasEducation ? 'good' : 'improve',
        tip: hasEducation
          ? 'Education section present'
          : 'Add an Education section',
        explanation: hasEducation
          ? 'Education credentials are easy to locate.'
          : 'Include your degree, institution, and graduation year in an Education section.',
      },
      {
        type: hasSkillsSection ? 'good' : 'improve',
        tip: hasSkillsSection
          ? 'Dedicated Skills section'
          : 'Create a dedicated Skills section',
        explanation: hasSkillsSection
          ? 'Grouping technical and core skills in one section improves quick 6-second recruiter scans.'
          : 'Add a scannable Skills section near the top or bottom of your resume.',
      },
    ];

    const skillsTips: {
      type: 'good' | 'improve';
      tip: string;
      explanation: string;
    }[] = [
      {
        type: matchedKeywords.length >= 3 ? 'good' : 'improve',
        tip:
          matchedKeywords.length >= 3
            ? `Matched ${matchedKeywords.length} role-relevant skills`
            : 'Improve skill alignment with job description',
        explanation:
          matchedKeywords.length >= 3
            ? `Strong overlap with target role terms: ${matchedKeywords.slice(0, 6).join(', ')}.`
            : 'Mirror exact tool names, frameworks, and domain terms from the job description in your Skills and Experience.',
      },
      {
        type: missingKeywords.length === 0 ? 'good' : 'improve',
        tip:
          missingKeywords.length === 0
            ? 'Comprehensive keyword coverage'
            : 'Consider adding missing role keywords',
        explanation:
          missingKeywords.length > 0
            ? `Terms from the job description not found in your resume: ${missingKeywords.slice(0, 6).join(', ')}.`
            : 'Your resume covers the primary terms from the provided job description.',
      },
    ];

    return {
      overallScore,
      ATS: { score: atsScore, tips: atsTips },
      toneAndStyle: { score: toneScore, tips: toneTips },
      content: { score: contentScore, tips: contentTips },
      structure: { score: structureScore, tips: structureTips },
      skills: { score: skillsScore, tips: skillsTips },
    };
  }
}
