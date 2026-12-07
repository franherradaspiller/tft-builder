// Campeones desbloqueables del Set 19 y lo que pide el juego para desbloquearlos.
// Se mantiene a mano (no lo genera ningún script). Fuente: https://seemeta.com/en/tft/set-19/unlocks (en inglés, como en el juego)
// (revisado el 06/12/2026). Riot puede cambiar los requisitos en cada parche: revisalos al actualizar.
// Si un campeón tiene varias formas de desbloquearse, van todas en la lista (alcanza con una).
// Barón Nashor también es desbloqueable, pero no está en data/set19.js.
window.TFT_UNLOCKS = {
  DA_Kobuko19: ['2-star Ziggs with 1 item.'],
  DA_Ashe19: ['A Beach Pop champion with 2 items.'],
  DA_Lulu19: ['Have your Hyperpop champions cast 10 times with the trait active.'],
  DA_Samira19: ['2 items on a Classical, Renegade, or Trickshot champion.'],
  DA_Seraphine19_Indie: ['Reroll 4 times before Stage 2 Carousel.'],
  DA_Tristana19: ['Get 5 kills with Hyperpop active.'],
  DA_Evelynn19: ['3 unique K/DA or Renegade champions.'],
  DA_Tibbers19: ['2-star Annie holding 1 item.'],
  DA_Alistar19: ['A Chain Vest equipped to a Caster or Marksman.'],
  DA_Alune19: ['4 unique Heartsteel or Prodigy champions.'],
  DA_Jinx19: ['3 items on an Ionic Spark or Hitmaker champion.'],
  DA_Kayle19: ['4 unique Pentakill or Swiftstriker champions.'],
  DA_Thresh19: ['Enemies spend 275 seconds Captivated by Classical.'],
  DA_Vayne19: ['5 unique star levels of Rock or Trickshot.'],
  DA_Wukong19: ['Allies deal 25000 damage while fielding Xayah.'],
  DA_Yasuo19: ['6 unique star levels of True Damage or Slayer champions.'],
  DA_Zac19: ['5 unique Beach Pop or Juggernaut champions.'],
  DA_AkaliKDA19: ['12 unique star levels of K/DA without True Damage Akali unlocked.'],
  DA_Akali_TrueDamage19: ['Earn 320 True Damage Bling without K/DA Akali unlocked.'],
  DA_Aphelios19: ['2-star Alune or Yone.'],
  DA_Gwen19: ['Ionic Spark fans cheer 250 times.'],
  DA_Janna19: ['Earn 25 interest while fielding Xayah.'],
  DA_LeeSin19: ['Deal 40 player damage while fielding Xayah.'],
  DA_Mordekaiser19: ['9 unique star levels of Pentakill.'],
  DA_Pyke19: ['Have 85 or more gold at the end of combat.'],
  DA_Taliyah19: ['A champion of each cost starts in a Beach Pop hex.'],
  DA_Teemo19: ['Collect 900 Hyperpop Hype.'],
  DA_Vladimir19: ['Only 1 champion in the 2 front rows of the battlefield.'],
  DA_Rakan19: ['Win 4 combats in a row at Level 8+.', 'Lose 3 combats in a row at Level 8+.'],
  DA_Smeech19: ['Activate 9 or more non-unique traits.'],
  DA_Sona19: ['Collab champions are inspired 20 times during player combat.'],
};
// Nivel mínimo del jugador para poder desbloquearlo (antes de ese nivel no cuenta). Los que no están no piden nivel.
// Fuentes: https://www.hexandroll.com/en/guides/tft-set-19-unlockable-champions/ y https://www.pivottft.com/guides/tft-set-19-unlockable-champions/ (revisado el 07/12/2026).
window.TFT_UNLOCK_LEVELS = {
  DA_Alistar19: 7, DA_Alune19: 7, DA_Jinx19: 7, DA_Kayle19: 7, DA_Vayne19: 7, DA_Yasuo19: 7, DA_Zac19: 7, DA_Pyke19: 7,
  DA_Vladimir19: 8, DA_Rakan19: 8, DA_Smeech19: 9, DA_Sona19: 10,
};
