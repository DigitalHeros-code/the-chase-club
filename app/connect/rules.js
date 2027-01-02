import { DATING_ENABLED } from '../../lib/connect';

export const RULES = [
  'Everyone is 18+ and verified with a live selfie before they can see people or join plans.',
  'First meets happen in public: at a club run, or at a busy place you choose.',
  'The exact meet point of a plan is shown only to people the host accepts.',
  'You can chat only after the other person accepts. Phone numbers, emails and payment IDs are hidden in chat.',
  ...(DATING_ENABLED ? ['Match chats close 48 hours after the run.'] : []),
  'Never send money, share OTPs, or move to another app because someone pushes you to.',
  'Nobody is filtered or judged by religion, caste, community, income or looks. Plans that try to are removed.',
  'Block is instant and silent. Reports go to Club Admin, who can pause a profile.'
];
