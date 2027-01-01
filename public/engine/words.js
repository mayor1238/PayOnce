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
