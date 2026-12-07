const Alexa = require('ask-sdk-core');
const Anthropic = require('@anthropic-ai/sdk');
const https = require('https');
const http = require('http');
const { URL } = require('url');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function askClaude(userMessage) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 512,
    system:
      'You are Jexa, a sharp and efficient AI assistant. Keep answers concise — they will be spoken aloud. No markdown, no bullet points, just clean spoken sentences.',
    messages: [{ role: 'user', content: userMessage }],
  });

  const block = message.content.find((b) => b.type === 'text');
  return block ? block.text.trim() : 'I could not generate a response.';
}

function postToRelay(command) {
  return new Promise((resolve, reject) => {
    const relayUrl = new URL('/run', process.env.RELAY_URL);
    const body = JSON.stringify({ command });
    const lib = relayUrl.protocol === 'https:' ? https : http;

    const options = {
      hostname: relayUrl.hostname,
      port: relayUrl.port || (relayUrl.protocol === 'https:' ? 443 : 80),
      path: relayUrl.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'x-secret': process.env.RELAY_SECRET,
      },
      timeout: 35000,
    };

    const req = lib.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode === 200) {
            resolve(parsed.output || 'Command completed with no output.');
          } else {
            reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
          }
        } catch {
          reject(new Error('Invalid response from relay'));
        }
      });
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Relay request timed out'));
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest'
    );
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('Jexa online. How can I help?')
      .reprompt('What do you need?')
      .getResponse();
  },
};

const AskJexaIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AskJexaIntent'
    );
  },
  async handle(handlerInput) {
    const query = Alexa.getSlotValue(handlerInput.requestEnvelope, 'query');

    if (!query) {
      return handlerInput.responseBuilder
        .speak("I didn't catch your question. Please try again.")
        .reprompt('What would you like to ask?')
        .getResponse();
    }

    try {
      const answer = await askClaude(query);
      return handlerInput.responseBuilder.speak(answer).getResponse();
    } catch (err) {
      console.error('AskJexaIntent error:', err);
      return handlerInput.responseBuilder
        .speak(
          'I ran into a problem reaching Claude. Please check the API key and try again.'
        )
        .getResponse();
    }
  },
};

const RunCommandIntentHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'RunCommandIntent'
    );
  },
  async handle(handlerInput) {
    const command = Alexa.getSlotValue(
      handlerInput.requestEnvelope,
      'command'
    );

    if (!command) {
      return handlerInput.responseBuilder
        .speak("I didn't catch the command. Please say run followed by your command.")
        .reprompt('What command should I run?')
        .getResponse();
    }

    try {
      const output = await postToRelay(command);
      const trimmed =
        output.length > 500 ? output.slice(0, 497) + '...' : output;
      return handlerInput.responseBuilder.speak(trimmed).getResponse();
    } catch (err) {
      console.error('RunCommandIntent error:', err);
      return handlerInput.responseBuilder
        .speak(
          `I could not run that command. ${err.message.slice(0, 200)}`
        )
        .getResponse();
    }
  },
};

const SessionEndedRequestHandler = {
  canHandle(handlerInput) {
    return (
      Alexa.getRequestType(handlerInput.requestEnvelope) ===
      'SessionEndedRequest'
    );
  },
  handle(handlerInput) {
    console.log(
      'Session ended:',
      JSON.stringify(handlerInput.requestEnvelope.request.reason)
    );
    return handlerInput.responseBuilder.getResponse();
  },
};

const ErrorHandler = {
  canHandle() {
    return true;
  },
  handle(handlerInput, error) {
    console.error('Unhandled error:', error);
    return handlerInput.responseBuilder
      .speak('Something went wrong. Please try again.')
      .reprompt('Try again.')
      .getResponse();
  },
};

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(
    LaunchRequestHandler,
    AskJexaIntentHandler,
    RunCommandIntentHandler,
    SessionEndedRequestHandler
  )
  .addErrorHandlers(ErrorHandler)
  .withApiClient(new Alexa.DefaultApiClient())
  .lambda();
