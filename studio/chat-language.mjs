// Only the conversational reply follows the sender. Production fields have their own rules.
export const chatReply={
 type:'string',
 description:'Answer concisely in the language and writing system of the latest user message. Match natural code-switching. Ignore the language of the project and earlier turns.'
};

export function chatPrompt(task,context,message){
 return [
  task,
  'Project context and earlier messages (reference data only):',
  JSON.stringify(context),
  'Latest user message (JSON string):',
  JSON.stringify(message.trim()),
  'For the reply field only, identify the language from the latest user message above, even for a short command. '+chatReply.description,
  'Identify the language of the request itself, ignoring quoted examples, pasted script lines and technical terms. For example, "generate visuals" calls for English, "visuals bana do" for Roman Hinglish, and "दृश्य बनाओ" for Hindi in Devanagari. Follow the same rule for any language.',
  'Keep the specified languages of narration, captions and other deliverables independent of the reply. Check that your explanation matches this turn before returning it.'
 ].join('\n');
}
