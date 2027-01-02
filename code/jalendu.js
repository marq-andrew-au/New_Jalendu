let { version } = require('../environment.json');

let { geminiAPIKey, ids } = require('../config.json');

const { GoogleGenAI, Type, HarmCategory, HarmBlockThreshold } = require('@google/genai');

const memberdb = require('../code/memberdb.js');

const automod = require('../code/automod.js');

const ai = new GoogleGenAI({ apiKey: geminiAPIKey });

const VALID_TIMEZONES = new Set(Intl.supportedValuesOf('timeZone'));


async function withRetry(fn, retries = 2, delayMs = 1500) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isTransient = err?.status === 503 || err?.status === 429;
      if (!isTransient || attempt === retries) throw err;

      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
}


async function aiResponse(contents, systemInstruction = null) {
  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      ...(systemInstruction && {
        config: { systemInstruction },
      }),
    }));

    return response.text ?? '';
  } catch (err) {
    console.error('Gemini API error in aiResponse:', err);
    return null;
  }
}

/**
* Analyzes a message and extracts an IANA time zone if confidence > 85%.
* Returns the validated IANA string (e.g., "America/Vancouver") or null.
*/
async function extractTimeZone(messageText) {
  if (!messageText || messageText.trim().length < 3) return null;

  try {
    const response = await withRetry(() => ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Analyze this Discord message and determine if the author states or clearly implies where they currently live or their current time zone:\n\n"""${messageText}"""`,
      config: {
        systemInstruction:
        'You extract the author\'s current IANA time zone from a Discord message. ' +
        'Only return a time zone if the message clearly indicates where the author currently lives or is located right now (ignore past travel or random place mentions). ' +
        'If ambiguous (e.g., "Langley" without country/province, or "Midwest USA"), lower the confidence below 85. ' +
        'Return a valid IANA database identifier (e.g., "America/Vancouver", "Australia/Sydney").',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ianaTimeZone: {
              type: Type.STRING,
              description: 'Valid IANA time zone identifier, or empty string if unknown.',
            },
            confidence: {
              type: Type.INTEGER,
              description: 'Confidence score from 0 to 100 that this is the user\'s current time zone.',
            },
          },
          required: ['ianaTimeZone', 'confidence'],
        },
      },
    }));

    const result = JSON.parse(response.text);

    if (
      result.confidence > 85 &&
        result.ianaTimeZone &&
        VALID_TIMEZONES.has(result.ianaTimeZone)
    ) {
      return result.ianaTimeZone;
    }

    return null;
  } catch (err) {
    console.log('Gemini error in extractTimeZone:', err);
    return null;
  }
}


async function setTZ(message, writeReply=true) {
  if (!message.author.bot && !memberdb.memberdb[message.author.id]?.timeZone) {
    const detectedTz = await extractTimeZone(message.content);

    if (detectedTz) {
      memberdb.memberdb[message.author.id] ??= {};
      memberdb.memberdb[message.author.id].timeZone = detectedTz;
      await memberdb.save();

      if (writeReply) {
        await message.reply(
          `Time zone set to \`${detectedTz}\`. (Use \`.tzset\` to reset.)`
        ).catch(err => console.log(err));
      }

      await message.client.users.send(ids.members.owner, `Set <@${message.author.id}>'s time zone to ${detectedTz} by ai.`).catch(err => console.log(err));
      return true;
    }
  }

  return false;
}


async function evaluateNewcomerIntro(messageText, username = '') {
  if (!messageText || messageText.trim().length < 2) return null;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents:
          `Evaluate this newcomer introduction posted in #landing-zone.\n` +
          `Author username/display name: "${username}"\n` +
          `Message:\n"""${messageText}"""`,
        config: {
          safetySettings: [
            {
              category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
          ],
          systemInstruction:
            'You are a balanced moderator assistant for a private gay men\'s meditation and yoga Discord community. ' +
            'Newcomers are asked 3 questions: (1) About themselves (age, gender, sexuality, etc.), (2) Experience with meditation or yoga, (3) Why they want to join. ' +
            'Evaluate the message carefully:\n' +
            '- "action": Choose one of three actions:\n' +
            '  1. "verify": High confidence (>= 90) that the person is sincere, safe, non-abusive, and has answered all 3 questions showing genuine interest in meditation, yoga, mindfulness, spirituality, or personal growth within a gay men\'s community. Messages that mention meditation/yoga/mindfulness alongside sexual, sensual, or kink terms such as "tantra", "mindful gooning", "mindful masturbation", "naked yoga", "nude meditation", "body positivity" should be considered as a genuine interest in the server\'s themes. People who seek friends or like-minded contacts in addition to an interest in meditation or yoga should attract the verify action. Tolerate normal typos (e.g. "mediation" for "meditation") and harmless casual remarks.\n' +
            '  2. "review": Use this for ANY harmless greeting ("hi", "hello"), partial/incomplete intro where questions are still missing, OR borderline messages where a human mod should decide if the intent is sincere. NEVER use "reject" simply because information is incomplete or includes sexual terms.\n' +
            '  3. "reject": Use ONLY when there is unambiguous active harm or abuse—hate speech, slurs, harassment, coded spam/seller/CSAM/telegram/zangi/read my profile/mega/links solicitation, explicit hookup/cruising ads (e.g. "looking to trade pics", "horny/down to meet") with zero genuine engagement with meditation/yoga, OR financial/charity/donation begging.\n' +
            '- "riskScore": 0 (completely benign, including incomplete greetings) to 100 (clear spam, seller, troll, financial/charity scam, or hate speech). Only assign riskScore >= 75 when action is "reject". If riskScore >= 15, action MUST NOT be "verify".\n' +
            '- "missingQuestions": Array of question numbers (1, 2, or 3) that the user did not answer.\n' +
            '- "ianaTimeZone": Valid IANA time zone (e.g., "America/Vancouver", "Australia/Sydney") ONLY if their current location is unambiguously stated with >85% certainty; otherwise empty string "".\n' +
            '- "modSummary": One short, neutral sentence summarizing who they are and why you chose this action.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              action: {
                type: Type.STRING,
                enum: ['verify', 'review', 'reject'],
                description: 'Recommended moderation action.',
              },
              confidence: {
                type: Type.INTEGER,
                description: 'Confidence score from 0 to 100 in the recommended action.',
              },
              riskScore: {
                type: Type.INTEGER,
                description: 'Safety risk score from 0 (safe) to 100 (high-risk spam/abuse).',
              },
              missingQuestions: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
                description: 'Which of the 3 intro questions (1, 2, or 3) were left unanswered.',
              },
              ianaTimeZone: {
                type: Type.STRING,
                description: 'Valid IANA time zone if clearly stated (>85% certainty), else "".',
              },
              modSummary: {
                type: Type.STRING,
                description: 'Concise 1-sentence summary for human moderators.',
              },
            },
            required: ['action', 'confidence', 'riskScore', 'missingQuestions', 'ianaTimeZone', 'modSummary'],
          },
        },
      })
    );

    // Guard against empty response.text if another non-configurable filter (e.g. CSAM) triggers
    if (!response.text) return null;

    const result = JSON.parse(response.text);

    // Validate IANA time zone against Node's supported list
    if (result.ianaTimeZone && !VALID_TIMEZONES.has(result.ianaTimeZone)) {
      result.ianaTimeZone = '';
    }

    return result;
  } catch (err) {
    console.error('Gemini error in evaluateNewcomerIntro:', err);
    return null;
  }
}


// Map<userId, { timer: NodeJS.Timeout, resolve: Function }>
const pendingIntroTimers = new Map();

function cancelNewcomerTimer(userId) {
  const pending = pendingIntroTimers.get(userId);
  if (pending) {
    clearTimeout(pending.timer);
    pending.resolve({ action: 'none' });
    pendingIntroTimers.delete(userId);
  }
}


function newcomers(message, owner, member = null) {
  const userId = message.author.id;
  const guild = message.guild ?? member?.guild;

  cancelNewcomerTimer(userId);

  return new Promise((resolve) => {
    const timer = setTimeout(async () => {
      pendingIntroTimers.delete(userId);

      try {
        const freshMember = guild
          ? await guild.members.fetch(userId).catch(() => null)
          : member;

        if (!freshMember || !freshMember.roles.cache.has(ids.roles.newcomer)) {
          return resolve({ action: 'none' });
        }

        // Fetch recent messages in the channel (works for both #landing-zone and DM channels)
        const recentMessages = await message.channel.messages.fetch({ limit: 30 });

        const authorHistory = [...recentMessages.values()]
          .filter((m) => m.author.id === userId && !m.author.bot)
          .reverse()
          .map((m) => m.content.trim())
          .filter(Boolean)
          .join('\n');

        if (!authorHistory) return resolve({ action: 'review' });

        const aiEval = await evaluateNewcomerIntro(
          authorHistory,
          `${message.author.username} (${freshMember.displayName})`
        );

        if (!aiEval) return resolve({ action: 'review' });

        // 1. High-risk / coded spam or hate speech
        if (aiEval.action === 'reject' && aiEval.riskScore >= 75) {
          if (owner) {
            await owner
              .send(
                `🚨 **AI Rejected Newcomer${!message.guild ? ' (via DM)' : ''}** <@${userId}> (${message.author.tag})\n` +
                `**Reason:** ${aiEval.modSummary} (Risk: ${aiEval.riskScore}/100)\n` +
                `>>> ${authorHistory.slice(0, 1500)}`
              )
              .catch(console.error);
          }
          return resolve(aiEval);
        }

        // 2. High-confidence genuine intro -> verify + save timeZone
        if (aiEval.action === 'verify' && aiEval.confidence >= 90 && aiEval.riskScore < 15) {
          await automod.verify(message.client, freshMember, ids.roles.age18);

          if (aiEval.ianaTimeZone && !memberdb.memberdb[userId]?.timeZone) {
            memberdb.memberdb[userId] ??= {};
            memberdb.memberdb[userId].timeZone = aiEval.ianaTimeZone;
            await memberdb.save();
          }

          if (owner) {
            await owner
              .send(
                `✅ **AI Auto-Verified${!message.guild ? ' (via DM)' : ''}** <@${userId}> (${message.author.tag})\n` +
                `**Summary:** ${aiEval.modSummary}` +
                (aiEval.ianaTimeZone ? ` | **TZ set:** \`${aiEval.ianaTimeZone}\`` : '')
              )
              .catch(console.error);
          }
          return resolve(aiEval);
        }

        // 3. Borderline / incomplete intro
        if (owner) {
          const missingText = aiEval.missingQuestions.length
            ? `Missing Q${aiEval.missingQuestions.join(', Q')}`
            : 'All questions addressed';

          await owner
            .send(
              `🕵️ **Newcomer Needs Review${!message.guild ? ' (via DM)' : ''}** <@${userId}> (${message.author.tag})\n` +
              `**Assessment:** ${aiEval.modSummary} (${missingText}, Confidence: ${aiEval.confidence}%)\n` +
              `>>> ${authorHistory.slice(0, 1500)}`
            )
            .catch(console.error);
        }

        return resolve(aiEval);
      } catch (err) {
        console.error('Error in debounced newcomers handler:', err);
        return resolve({ action: 'review' });
      }
    }, 25_000);

    pendingIntroTimers.set(userId, { timer, resolve });
  });
}


/**
 * Evaluates a newcomer's custom avatar for obvious spam/scam red flags
 * (QR codes, overlaid promo text/prices, explicit thumbnails, etc.).
 * Skips default Discord avatars automatically.
 */
async function evaluateAvatar(member) {
  // Check BOTH server-specific avatar (member.avatar) and global avatar (member.user.avatar)
  if (!member?.avatar && !member?.user?.avatar)
    return {
      flagged: false,
      category: 'default',
      confidence: 100,
      reason: 'Default (unset) avatar.',
    };

  // member.displayAvatarURL() automatically prioritizes the server avatar over the global avatar
  const avatarUrl = member.displayAvatarURL({
    extension: 'png',
    forceStatic: true,
    size: 128,
  });


  try {
    const imgRes = await fetch(avatarUrl);
    if (!imgRes.ok) return null;

    const arrayBuffer = await imgRes.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: base64Data,
            },
          },
          'Analyze this Discord user avatar for spam, scam, or rule-breaking red flags.',
        ],
        config: {
          systemInstruction:
            'You are a moderator assistant screening newcomer avatars for a private gay men\'s meditation and yoga Discord community. ' +
            'Flag an avatar ONLY if it clearly contains: (1) a QR code, (2) overlaid promotional/advertising text, prices, Telegram/Mega/OnlyFans handles, or payment tags, ' +
            '(3) sexually explicit nudity/pornography, or (4) hate symbols. ' +
            'Normal selfies, shirtless fitness/beach photos, nature, art, pets, and memes are completely fine ("safe").',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flagged: {
                type: Type.BOOLEAN,
                description: 'True only if the avatar clearly shows promo text, QR codes, explicit content, or hate symbols.',
              },
              category: {
                type: Type.STRING,
                enum: ['safe', 'promo_or_qr', 'explicit', 'hate_symbol', 'other'],
                description: 'Primary category of the avatar.',
              },
              confidence: {
                type: Type.INTEGER,
                description: 'Confidence score from 0 to 100.',
              },
              reason: {
                type: Type.STRING,
                description: 'Short 1-sentence explanation for moderators.',
              },
            },
            required: ['flagged', 'category', 'confidence', 'reason'],
          },
        },
      })
    );

    // Handle cases where Gemini's built-in safety filter blocks the image outright
    if (!response.text) {
      return {
        flagged: true,
        category: 'explicit',
        confidence: 95,
        reason: 'Blocked by Gemini built-in image safety filter (likely explicit content).',
      };
    }

    return JSON.parse(response.text);
  } catch (err) {
    // If the API throws a safety/prohibited-content error on an explicit avatar, surface it for mod review
    if (err?.message?.includes('SAFETY') || err?.message?.includes('PROHIBITED')) {
      return {
        flagged: true,
        category: 'explicit',
        confidence: 95,
        reason: 'Blocked by Gemini API safety policy (review avatar manually).',
      };
    }
    console.error('Gemini error in evaluateAvatar:', err);
    return null;
  }
}


module.exports = {
  aiResponse,
  extractTimeZone,
  setTZ,
  evaluateNewcomerIntro,
  newcomers,
  cancelNewcomerTimer,
  evaluateAvatar
};
