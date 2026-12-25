// Labels are what people browse by: a short list, built from the hymnal's many themes and topics.
const THEMES = {
  Christmas: ['Christmas'], Advent: ['Advent'], Epiphany: ['Epiphany', 'Transfiguration'],
  'Holy Week and Lent': ['Lent', 'Palm sunday', 'Good thursday', 'Good friday'], Easter: ['Easter', 'Ascension'],
  'Holy Spirit': ['Pentecost'], Communion: ["Lord's supper"], Baptism: ['Baptismal life'], Missions: ['Missions'], Prayer: ['Prayer'],
  Praise: ['Praise', 'Trinity', 'Opening songs'], Thanksgiving: ['Thanksgiving', 'Stewardship'], 'Morning and evening': ['Morning', 'Evening'],
  'Heaven and hope': ['Heaven', 'End times', 'Funeral'], 'Trust and comfort': ['Trust', 'Cross and comfort'],
  'Grace and salvation': ['Redeemer', 'Justification', 'Reformation', 'Confession/absolution'], 'Following Jesus': ['Consecration', 'New obedience'],
  'Word of God': ['Word of god'], 'Church and home': ['Communion of saints', 'Christian home', 'Closing songs'],
};
const TOPICS = { Easter: 'Easter', "Lord's Supper": 'Communion', Baptism: 'Baptism', Prayer: 'Prayer', Morning: 'Morning and evening', Evening: 'Morning and evening', Harvest: 'Thanksgiving', Missions: 'Missions' };
export function labelsFor(theme, topics = []) {
  const main = Object.keys(THEMES).find(l => THEMES[l].includes(theme));
  if (!main) throw new Error('no label for theme ' + theme);
  return [...new Set([main, ...topics.map(t => TOPICS[t]).filter(Boolean)])];
}
