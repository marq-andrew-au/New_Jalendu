let { version } = require('../environment.json');

let { geminiAPIKey, ids } = require('../config.json');

const { GoogleGenAI, Type } = require('@google/genai');

const memberdb = require('../code/memberdb.js');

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
          `Welcome! I (bot) noticed you mentioned your location, so I've taken the liberty of setting your time zone to \`${detectedTz}\`. ` +
          `(You can change this by sending \`.tzset\` in a DM to me or in <#${ids.channels.botCommands}>.)`
        ).catch(err => console.log(err));
      }

      await message.client.users.send(ids.members.owner, `Set <@${message.author.id}>'s time zone to ${detectedTz} by ai.`).catch(err => console.log(err));
    }
  }
}


module.exports = {
  aiResponse,
  extractTimeZone,
  setTZ
};
