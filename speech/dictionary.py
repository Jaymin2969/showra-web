"""Build the first-pronunciation English lexicon from CMUdict, via stdin."""
import re, sys, json
phones = dict(zip(
    "AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH".split(),
    "ɑː æ ʌ ɔː aʊ aɪ b tʃ d ð ɛ ɜː eɪ f ɡ h ɪ iː dʒ k l m n ŋ oʊ ɔɪ p ɹ s ʃ t θ ʊ uː v w j z ʒ".split()
))
phones.update(AH0='ə',ER0='ɚ',IY0='i',ER='ɜːɹ')
words={}
for line in sys.stdin:
    word,*sounds=line.partition('#')[0].split()
    if not re.fullmatch("[a-z]+(?:'[a-z]+)?",word):continue
    words[word]=''.join(('ˈ' if x.endswith('1') else 'ˌ' if x.endswith('2') else '') + phones.get(x,phones[x.rstrip('012')]) for x in sounds)
json.dump(words,sys.stdout,ensure_ascii=False,separators=(',',':'))
