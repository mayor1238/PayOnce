// The fixed answers, spoken first every time. PENDING REVIEW: have a fluent speaker check the Yoruba and Pidgin.
export const LANGS = { en: 'English', pcm: 'Pidgin', yo: 'Yorùbá' };
export const HEAD = {
  received: { buyer: 'It landed', seller: 'Paid. Release the goods' },
  pending: { buyer: 'Wait. Don’t pay again', seller: 'Wait. Don’t release yet' },
  unknown: { buyer: 'Not known. Don’t pay again', seller: 'Not known. Don’t release yet' },
  failed: { buyer: 'It failed. Wait for your refund', seller: 'It failed. Don’t release' },
  reversed: { buyer: 'Safe to pay again', seller: 'Refunded. Ask them to pay again' },
  declined: { buyer: 'It was refused. Check your balance', seller: 'It was refused. Don’t release' },
  unfinished: { buyer: 'You haven’t finished paying', seller: 'They haven’t finished paying' },
};
export const SAY = {
  en: {
    received: { buyer: 'The money has reached the seller. Do not pay again.', seller: 'The money is in your account. You can release the goods.' },
    pending: { buyer: 'Do not pay again. Your money is still on the way. Please wait a little.', seller: 'Do not release the goods yet. The money is still on the way.' },
    unknown: { buyer: 'Do not pay again. Nobody can confirm where the money is yet. Call your bank.', seller: 'Do not release the goods yet. Nobody can confirm the payment.' },
    failed: { buyer: 'This payment will not arrive, but your money is not back yet. Wait for the refund before you pay again.', seller: 'This payment will not arrive. Do not release the goods.' },
    reversed: { buyer: 'Your money is back in your account. It is safe to pay again.', seller: 'That payment was returned to the buyer. They can pay you again now.' },
    declined: { buyer: 'This payment was refused. If money left your account, wait for it to come back. If nothing left, you can try again.', seller: 'This payment was refused. Do not release the goods.' },
    unfinished: { buyer: 'You have not finished this payment. Go back and finish it. Do not start another one.', seller: 'The buyer has not finished paying. Do not release the goods.' },
  },
  pcm: {
    received: { buyer: 'The money don enter seller account. No send am again.', seller: 'The money don enter your account. You fit release the goods.' },
    pending: { buyer: 'No send am again. Your money still dey road. Abeg wait small.', seller: 'No release the goods yet. The money still dey road.' },
    unknown: { buyer: 'No send am again. Nobody fit confirm where the money dey now. Call your bank.', seller: 'No release the goods yet. Nobody fit confirm the payment.' },
    failed: { buyer: 'This money no go enter, but dem never return am to you. Wait make the refund land before you pay again.', seller: 'This money no go enter. No release the goods.' },
    reversed: { buyer: 'Your money don come back. You fit pay again now.', seller: 'Dem don return that money to the buyer. Make dem pay you again now.' },
    declined: { buyer: 'Dem refuse this payment. If money comot from your account, wait make e come back. If nothing comot, you fit try again.', seller: 'Dem refuse this payment. No release the goods.' },
    unfinished: { buyer: 'You never finish this payment. Go back finish am. No start another one.', seller: 'The buyer never finish to pay. No release the goods.' },
  },
  yo: {
    received: { buyer: 'Owó náà ti wọlé sí àkántì ẹni tó ń tajà. Má tún san án.', seller: 'Owó náà ti wọlé sí àkántì rẹ. O lè gbé ọjà náà fún oníbàárà.' },
    pending: { buyer: 'Má tún san án. Owó náà ṣì wà lójú ọ̀nà. Jọ̀wọ́, dúró díẹ̀.', seller: 'Má tíì gbé ọjà náà sílẹ̀. Owó náà ṣì wà lójú ọ̀nà.' },
    unknown: { buyer: 'Má tún san án. A kò tíì mọ ibi tí owó náà wà. Pe báńkì rẹ.', seller: 'Má tíì gbé ọjà náà sílẹ̀. A kò tíì lè fìdí owó náà múlẹ̀.' },
    failed: { buyer: 'Owó yìí kò ní wọlé, ṣùgbọ́n kò tíì padà sọ́dọ̀ rẹ. Dúró dìgbà tó bá padà kí o tó tún san án.', seller: 'Owó yìí kò ní wọlé. Má gbé ọjà náà sílẹ̀.' },
    reversed: { buyer: 'Owó rẹ ti padà sínú àkántì rẹ. O lè tún san án báyìí.', seller: 'Owó náà ti padà sọ́dọ̀ oníbàárà. Wọ́n lè tún san án fún ọ báyìí.' },
    declined: { buyer: 'Wọn kò gba owó yìí. Bí owó bá kúrò ní àkántì rẹ, dúró kí ó padà. Bí kò bá kúrò, o lè gbìyànjú lẹ́ẹ̀kan sí i.', seller: 'Wọn kò gba owó yìí. Má gbé ọjà náà sílẹ̀.' },
    unfinished: { buyer: 'O kò tíì parí sísan owó yìí. Padà lọ parí rẹ̀. Má bẹ̀rẹ̀ òmíràn.', seller: 'Oníbàárà kò tíì parí sísan owó. Má gbé ọjà náà sílẹ̀.' },
  },
};
export const WHICH = {
  en: (a, x) => `I can see a payment of ${a}, not ${x}. Is that the one you mean?`,
  pcm: (a, x) => `I see one payment of ${a}, no be ${x}. Na that one you mean?`,
  yo: (a, x) => `Mo rí owó ${a}, kì í ṣe ${x}. Ṣé èyí lo ń sọ?`,
};

// What PayOnce says while carrying out an instruction. Same language review needed.
export const ERRAND = {
  en: { turn: 'I’ve changed my mind', ask: 'What should I do?', sw: 'Send to their OPay instead', keep: 'Leave it', stop: 'Stop everything', once: 'Paid once: ₦15,000', yes: 'Yes, send it', got: 'You said',
    wait: ['Not sent yet', `I’ll send to OPay only if the first money comes back.`], waitKeep: ['Leaving it', 'I’m watching the first payment.'], sending: ['Sending to OPay', 'The first money came back, so this is safe.'], sent: ['Sent to OPay', 'The first money came back first. You paid only once.'], left: ['It landed. I left it', 'The first money arrived, so I sent nothing to OPay.'], stopped: ['Stopped', 'I won’t send anything new. I can’t pull back money already sent.'], tell: ['Your money is back', 'I sent nothing. You can pay again when you want.'], confirm: ['Send to OPay now?', 'Your money is back. You asked me to check with you first.'], closed: ['Still no answer', 'Nobody can confirm the first payment. I did not send twice. It may not have arrived, so call your bank.'], unclear: ['What should I do?', 'I didn’t understand. I have sent nothing. Tap a choice or tell me again.'] },
  pcm: { turn: 'I don change my mind', ask: 'Wetin make I do?', sw: 'Send am to their OPay', keep: 'Leave am', stop: 'Stop everything', once: 'You pay once: ₦15,000', yes: 'Yes, send am', got: 'You talk say',
    wait: ['I never send am', `I go send to OPay only if the first money come back.`], waitKeep: ['I leave am', 'I dey watch the first payment.'], sending: ['I dey send to OPay', 'The first money don come back, so e safe.'], sent: ['I don send to OPay', 'The first money come back first. You pay only once.'], left: ['E don enter. I leave am', 'The first money don enter, so I no send anything to OPay.'], stopped: ['I don stop', 'I no go send anything new. I no fit draw back money wey don go.'], tell: ['Your money don come back', 'I no send anything. You fit pay again when you want.'], confirm: ['Make I send to OPay now?', 'Your money don come back. You say make I ask you first.'], closed: ['Answer never come', 'Nobody fit confirm the first payment. I no send am two times. Maybe the money never enter, so call your bank.'], unclear: ['Wetin make I do?', 'I no understand. I never send anything. Press one or talk am again.'] },
  yo: { turn: 'Mo ti yí ọkàn padà', ask: 'Kí ni kí n ṣe?', sw: 'Fi ránṣẹ́ sí OPay rẹ̀', keep: 'Fi sílẹ̀', stop: 'Dá gbogbo rẹ̀ dúró', once: 'O san lẹ́ẹ̀kan: ₦15,000', yes: 'Bẹ́ẹ̀ ni, fi ránṣẹ́', got: 'O ní',
    wait: ['Mi ò tíì fi ránṣẹ́', `Màá fi ránṣẹ́ sí OPay tí owó àkọ́kọ́ bá padà nìkan.`], waitKeep: ['Mo fi sílẹ̀', 'Mo ń ṣọ́ owó àkọ́kọ́.'], sending: ['Mo ń fi ránṣẹ́ sí OPay', 'Owó àkọ́kọ́ ti padà, kò séwu.'], sent: ['Mo ti fi ránṣẹ́ sí OPay', 'Owó àkọ́kọ́ ló kọ́kọ́ padà. Ẹ̀ẹ̀kan ṣoṣo lo san.'], left: ['Ó ti wọlé. Mo fi sílẹ̀', 'Owó àkọ́kọ́ ti dé ọ̀dọ̀ rẹ̀, mi ò fi nǹkan kan ránṣẹ́ sí OPay.'], stopped: ['Mo ti dúró', 'Mi ò ní fi nǹkan tuntun ránṣẹ́. Mi ò lè dá owó tó ti lọ padà.'], tell: ['Owó rẹ ti padà', 'Mi ò fi nǹkan kan ránṣẹ́. O lè san án nígbà tó bá wù ẹ́.'], confirm: ['Ṣé kí n fi ránṣẹ́ sí OPay?', 'Owó rẹ ti padà. O ní kí n bi ẹ́ kọ́kọ́.'], closed: ['Kò tíì sí ìdáhùn', 'Kò sí ẹni tó lè fìdí owó àkọ́kọ́ múlẹ̀. Mi ò san án lẹ́ẹ̀mejì. Ó lè má tíì rí owó gbà, pe báńkì rẹ.'], unclear: ['Kí ni kí n ṣe?', 'Kò yé mi. Mi ò fi nǹkan kan ránṣẹ́. Tẹ ọ̀kan, tàbí tún un sọ.'] },
};

// The voice agent's own lines.
export const AGENT = {
  en: { hello: 'Hello Tola, this is PayOnce, from your bank. Please don’t worry. Your ₦15,000 to Iya Bose is delayed, and I am following it.', silent: 'Hello Tola, this is PayOnce, from your bank. Your ₦15,000 to Iya Bose is delayed. The network is not answering, so I keep asking.', failed: 'Hello Tola, this is PayOnce, from your bank. The other bank did not accept your ₦15,000 to Iya Bose.', landed: 'Hello, this is PayOnce.', watch: 'You can talk to me now. What would you like me to do?', no: 'I have stopped that.', unclear: 'I did not understand, so I have done nothing. You can ask me where the money is, or tell me what to do with it.', live: 'This is a Paystack test payment, so I can only check it here.',
    chips: ['Should I send it again?', 'Send it to their OPay instead', 'Stop everything'], place: 'Or type here', talk: 'Talk', hearing: 'Listening…', missed: 'I did not hear you. Try again, or tap one of the choices.', blocked: 'I cannot use the microphone. Tap a choice or type.' },
  pcm: { hello: 'Hello Tola, na PayOnce be this, from your bank. No worry. Your ₦15,000 to Iya Bose dey delay, but I dey follow am.', silent: 'Hello Tola, na PayOnce be this, from your bank. Your ₦15,000 to Iya Bose dey delay. Network never answer, so I still dey ask.', failed: 'Hello Tola, na PayOnce be this, from your bank. The other bank no gree collect your ₦15,000 to Iya Bose.', landed: 'Hello, na PayOnce be this.', watch: 'You fit talk to me now. Wetin you want make I do?', no: 'I don stop that one.', unclear: 'I no understand, so I never do anything. Ask me where the money dey, or tell me wetin make I do.', live: 'This na Paystack test payment, so I fit only check am.',
    chips: ['Make I send am again?', 'Send am to their OPay', 'Stop everything'], place: 'Or type am here', talk: 'Talk', hearing: 'I dey hear you…', missed: 'I no hear you. Try again, or press one.', blocked: 'I no fit use the microphone. Press one or type.' },
  yo: { hello: 'Ẹ n lẹ́ Tola, PayOnce ni mí, láti báńkì rẹ. Má bẹ̀rù. Owó ₦15,000 rẹ sí Iya Bose ń pẹ́ díẹ̀, mo sì ń tẹ̀lé e.', silent: 'Ẹ n lẹ́ Tola, PayOnce ni mí, láti báńkì rẹ. Owó ₦15,000 rẹ sí Iya Bose ń pẹ́ díẹ̀. Wọn kò tíì dáhùn, mo ṣì ń bèèrè.', failed: 'Ẹ n lẹ́ Tola, PayOnce ni mí, láti báńkì rẹ. Báńkì kejì kò gba ₦15,000 rẹ sí Iya Bose.', landed: 'Ẹ n lẹ́, PayOnce ni mí.', watch: 'O lè bá mi sọ̀rọ̀ báyìí. Kí ni o fẹ́ kí n ṣe?', no: 'Mo ti dá ìyẹn dúró.', unclear: 'Kò yé mi, nítorí náà mi ò ṣe nǹkan kan. Bi mí ibi tí owó wà, tàbí sọ ohun tí kí n ṣe.', live: 'Owó ìdánwò Paystack ni èyí, mo lè yẹ̀ ẹ́ wò nìkan.',
    chips: ['Ṣé kí n tún fi ránṣẹ́?', 'Fi ránṣẹ́ sí OPay rẹ̀', 'Dá gbogbo rẹ̀ dúró'], place: 'Tàbí kọ ọ́ síbí', talk: 'Sọ̀rọ̀', hearing: 'Mo ń gbọ́…', missed: 'Mi ò gbọ́ ẹ. Gbìyànjú lẹ́ẹ̀kan sí i.', blocked: 'Mi ò lè lo gbohùngbohùn. Tẹ ọ̀kan, tàbí kọ ọ́.' },
};

// When someone asks for the money back. It never promises what a bank may refuse.
export const REVERSE = {
  en: { pending: 'I have asked your bank to bring your ₦15,000 back. It has already left, so I cannot force it. I will send nothing else. Do not pay again until I tell you the money is back.', unknown: 'I have asked your bank to bring your ₦15,000 back, but the network is not answering yet. I will send nothing else. Do not pay again until I tell you the money is back.', failed: 'It is already on its way back to you, because the other bank did not accept it. I will tell you when it is in your account. Do not pay again yet.', received: 'The money has already reached Iya Bose, so I cannot pull it back. I have asked their bank to return it, but Iya Bose has to agree. Call Iya Bose too.', reversed: 'Your money is back in your account. I sent nothing else.' },
  pcm: { pending: 'I don tell your bank make dem return your ₦15,000. E don already comot, so I no fit force am. I no go send anything else. No pay again until I tell you say the money don come back.', unknown: 'I don tell your bank make dem return your ₦15,000, but network never answer. I no go send anything else. No pay again until I tell you say the money don come back.', failed: 'E don dey come back to you, because the other bank no collect am. I go tell you when e enter your account. No pay again yet.', received: 'The money don already reach Iya Bose, so I no fit draw am back. I don ask their bank make dem return am, but Iya Bose must agree. Call Iya Bose too.', reversed: 'Your money don come back to your account. I no send anything else.' },
  yo: { pending: 'Mo ti ní kí báńkì rẹ dá ₦15,000 rẹ padà. Ó ti kúrò, nítorí náà mi ò lè fi ipá mú un. Mi ò ní fi nǹkan mìíràn ránṣẹ́. Má tún san án títí màá fi sọ pé owó náà ti padà.', unknown: 'Mo ti ní kí báńkì rẹ dá ₦15,000 rẹ padà, ṣùgbọ́n wọn kò tíì dáhùn. Mi ò ní fi nǹkan mìíràn ránṣẹ́. Má tún san án títí màá fi sọ pé owó náà ti padà.', failed: 'Owó náà ti ń padà bọ̀ sọ́dọ̀ rẹ, nítorí báńkì kejì kò gbà á. Màá sọ fún ọ tó bá wọlé. Má tíì tún san án.', received: 'Owó náà ti dé ọ̀dọ̀ Iya Bose, mi ò lè fà á padà. Mo ti ní kí báńkì wọn dá a padà, ṣùgbọ́n Iya Bose gbọ́dọ̀ gbà. Pe Iya Bose náà.', reversed: 'Owó rẹ ti padà sínú àkántì rẹ. Mi ò fi nǹkan mìíràn ránṣẹ́.' },
};
