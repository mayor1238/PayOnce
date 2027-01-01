// Teach PayOnce how people really talk. Add a line: what someone says, and what they mean.
// question | switch | keep | stop | reverse | yes
export const EXAMPLES = [
  ['Reverse it', 'reverse'], ['I want my money back', 'reverse'], ['Abeg reverse the money', 'reverse'], ['I sent it to the wrong person', 'reverse'], ['Make una return my money', 'reverse'], ['Ẹ dá owó mi padà', 'reverse'], ['Cancel that transfer', 'reverse'],
  ['Send it to her OPay instead', 'switch'], ['Use the other account, but if this one don enter, leave am', 'switch'], ['Fi ránṣẹ́ sí OPay rẹ̀', 'switch'],
  ['Leave am, I go wait', 'keep'], ['Don’t send anything again o', 'stop'], ['Dá gbogbo rẹ̀ dúró', 'stop'],
  ['She never see alert', 'question'], ['Wetin dey happen?', 'question'], ['Níbo ni owó mi wà?', 'question'], ['Should I send it again?', 'question'], ['I’m scared, that is my rent money', 'question'], ['How long will it take?', 'question'], ['Has it been reversed?', 'question'],
];
