// Which songs are taken from the two extra sources, and what each is labelled.
// Only words and tunes published in 1930 or earlier belong here: those are public domain in the United States.

/** File name in the carol collection, title, and anything the score needs. */
export const CAROLS = [
  ['A Day, a Day of Glory'], ['As Lately We Watched'],
  ['Auld Lang Syne', { labels: ['Festive', 'New Year'] }],
  ['Away In A Manger-Kirkpatrick', { title: 'Away in a Manger (Cradle Song)', tune: 'Cradle Song' }],
  ['Bring a Torch, Jeanette, Isabella!', { fix: [['a -- knock', 'a\u2011 knock']] }],
  ['Carol of the Birds'],
  ['Christians, Awake, Salute the Happy Morn', { fix: [['gel -- men', 'gel\u2011 men']] }],
  ['Deck the Hall', { title: 'Deck the Halls', labels: ['Christmas', 'Festive'] }],
  ['Ding Dong Merrily on High'],
  ['Gloucestershire Wassail', { labels: ['Christmas', 'Festive'] }],
  ['Good Christian Men, Rejoice'],
  ['Good King Wenceslas-Woodward', { title: 'Good King Wenceslas' }],
  ['Hark! a Herald Voice is Calling', { labels: ['Advent'] }],
  ['How Great Our Joy!'], ['I Saw Three Ships', { fold: true, unfold: true }],
  ['In dulci jubilo', { title: 'In Dulci Jubilo' }], ['Infant Holy, Infant Lowly'],
  ['Jesus, the Light of the World', { fix: [['heav’n -- born', 'heav’n\u2011 born']] }],
  ['Jingle Bells', { labels: ['Christmas', 'Festive'], piano: true, fix: [['one -- horse', 'one\u2011 horse'], ['bob  tail', 'bob -- tail'], ['Two -- for -- ty', 'Two\u2011 for -- ty']] }],
  ['Jolly Old Saint Nicholas', { labels: ['Christmas', 'Festive'] }],
  ['Masters in This Hall'],
  ['O Christmas Tree', { labels: ['Christmas', 'Festive'] }],
  ['O Come, Divine Messiah', { labels: ['Advent'], fix: [['long -- lost', 'long\u2011 lost']] }],
  ['O Come, Little Children'],
  ['O Holy Night', { poet: 'Placide Cappeau (1808–1877), translated by John Sullivan Dwight (1813–1893)', pre: true, piano: true, beats: 116 }],
  ['Once in Royal David’s City'], ['Past Three a Clock'],
  ['Ring Out, Wild Bells-Mendelssohn', { title: 'Ring Out, Wild Bells', labels: ['New Year'] }],
  ['Shepherds! Shake Off Your Drowsy Sleep'],
  ['Still, Still, Still', { title: 'Still, Still, Still (German)' }],
  ['The Coventry Carol-Shaw', { title: 'Coventry Carol' }],
  ['The Golden Carol'], ['The Holly and the Ivy-English', { title: 'The Holly and the Ivy' }],
  ['The Sussex Carol', { title: 'Sussex Carol (On Christmas Night All Christians Sing)' }],
  ['The Truth From Above'],
  ['The Wassail Song', { title: 'Here We Come A-Wassailing', labels: ['Christmas', 'Festive'], fix: [['a -- was', 'a\u2011 was'], ['a -- wan', 'a\u2011 wan']] }],
  ['The Wexford Carol', { title: 'Wexford Carol (Good People All)' }],
  ['There’s a Song in the Air!', { title: "There's a Song in the Air" }],
  ['This Endris Night'],
  ['Unto us is born a Son', { title: 'Unto Us Is Born a Son', poet: 'Puer nobis nascitur, 15th Century, translated by George Ratcliffe Woodward (1848–1934)', composer: 'from Piæ Cantiones, 1582', fix: [['fray,\n  \\unset ignoreMelismata\n  And', 'fray,\n  And \\unset ignoreMelismata']] }],
  ['Watchman, Tell Us of the Night', { labels: ['Advent'] }],
  ['We Three Kings of Orient Are', { title: 'We Three Kings', piano: true, labels: ['Christmas', 'Epiphany'], fix: [['stone -- cold', 'stone\u2011 cold'], ['<< {fis4\\fermata( a8\\fermata)} {s8 s32 s16. s8}>>', 'fis4( a8)'], ['<< a4\\fermata( {s8 s32 s16.}>> c8\\fermata)', 'a4( c8)'], ['Sor -- rowing', 'Sor -- r’wing']] }],
  ['We Wish You a Merry Christmas', { labels: ['Christmas', 'Festive'] }],
  ['While Shepherds Watched Their Flocks-Handel', { title: 'While Shepherds Watched Their Flocks (Christmas)', tune: 'Christmas' }],
  ['While Shepherds Watched Their Flocks-Winchester Old', { title: 'While Shepherds Watched Their Flocks (Winchester Old)', tune: 'Winchester Old' }],
];

/** Labels, then song names as freehymns.org files them. */
export const FREE = {
  Christmas: 'GoTellItOnTheMountain RiseUpShepherdAndFollow TheBirthdayOfAKing ThouDidstLeaveThyThrone',
  Easter: 'BlessedRedeemer ComeYeFaithfulRaiseTheStrain TheDayOfResurrection TheHeadThatOnceWasCrowned ThineBeTheGlory',
  'Holy Week and Lent': 'JesusKeepMeNearTheCross LeadMeToCalvary ThereIsAGreenHillFarAway WhatWondrousLoveIsThis',
  'Holy Spirit': 'BlessedQuietness SpiritOfGodDescendUponMyHeart',
  Thanksgiving: 'ComeYeThankfulPeopleCome CountYourBlessings GodOfOurFathers WePlowTheFields',
  Prayer: 'EternalFatherStrongToSave HaveThineOwnWayLord LordSpeakToMeThatIMaySpeak SweetHourOfPrayer TeachMeThyWayOLord TellItToJesus',
  'Morning and evening': 'SunOfMySoul WhenMorningGildsTheSkies',
  'Church and home': 'GodBeWithYouTillWeMeetAgain JesusLovesTheLittleChildren OPerfectLove TellMeTheStoriesOfJesus',
  Missions: 'HoldTheFort LetTheLowerLightsBeBurning RiseUpOMenOfGod WorkForTheNightIsComing',
  Praise: 'AllThingsBrightAndBeautiful BeforeTheThroneOfGodAbove BlessedBeTheName BrethrenWeHaveMetToWorship ComeChristiansJoinToSing ComeThouAlmightyKing FairestLordJesus GreatIsThyFaithfulness JoinAllTheGloriousNames LoveDivineAllLovesExcelling MajesticSweetnessSitsEnthroned OWorshipTheKing PraiseHimPraiseHim RejoiceTheLordIsKing RejoiceYePureInHeart ReviveUsAgain SingPraiseToGodWhoReignsAbove ThisIsMyFathersWorld',
  'Heaven and hope': 'BeulahLand DwellingInBeulahLand FaceToFace InTheSweetByAndBy IvoryPalaces JustOverInTheGloryLand LifesRailwayToHeaven OnJordansStormyBanks ShallWeGatherAtTheRiver TheWayOfTheCross UncloudedDay WellUnderstandItBetterByAndBy WhatIfItWereToday WhenHeCometh WhenTheyRingTheGoldenBells WhenWeAllGetToHeaven WhisperingHope WillTheCircleBeUnbroken',
  'Trust and comfort': 'AShelterInTheTimeOfStorm AllTheWayMySaviorLeadsMe AnywhereWithJesus ConstantlyAbiding DoesJesusCare GodLeadsUsAlong GodMovesInAMysteriousWay HeHidethMySoul HidingInThee IMustTellJesus InTheGarden JesusIAmRestingResting JesusLoverOfMySoul JesusSaviorPilotMe JesusTheVeryThoughtOfThee JesusWhatAFriendForSinners LeaningOnTheEverlastingArms LeaveItThere LikeARiverGlorious MyAnchorHolds NearToTheHeartOfGod OnlyBelieve PeacePerfectPeace SafeInTheArmsOfJesus StandingOnThePromises StillSweeterEveryDay TakeTheNameOfJesusWithYou TheKingOfLoveMyShepherdIs TisSoSweetToTrustInJesus TrustingJesus TurnYourEyesUponJesus WeHaveAnAnchor WeRestOnThee WonderfulPeace YesterdayTodayForever',
  'Grace and salvation': 'AreYouWashedInTheBlood AriseMySoulArise AtCalvary ChristReceivethSinfulMen ComeUntoMe ComeYeSinnersPoorAndNeedy DownAtTheCross GraceGreaterThanOurSin HeLiftedMe HereIsLove IAmNotSkilledToUnderstand ILoveToTellTheStory IWillSingOfMyRedeemer IWillSingTheWondrousStory InMyHeartThereRingsAMelody InTheCrossOfChristIGlory JesusICome JesusIsTenderlyCallingYouHome JesusPaidItAll JesusSaves JesusThyBloodAndRighteousness JustAsIAmWithoutOnePlea LordImComingHome MarchingToZion NothingButTheBlood OHappyDayThatFixedMyChoice OhItIsWonderful OnceForAll OnlyTrustHim RedeemedHowILoveToProclaimIt SavedSaved ShowersOfBlessing SinceIHaveBeenRedeemed SinceJesusCameIntoMyHeart SoftlyAndTenderlyJesusIsCalling TellMeTheOldOldStory TellMeTheStoryOfJesus TheLightOfTheWorldIsJesus TheNinetyAndNine ThereIsAFountainFilledWithBlood ThereIsPowerInTheBlood TheresAWidenessInGodsMercy WhatAWonderfulSavior WhosoeverWill WonderfulWordsOfLife',
  'Following Jesus': 'BrightenTheCorner BringThemIn CloseToThee DareToBeADaniel DrawMeNearer FaithIsTheVictory GiveOfYourBestToTheMaster HigherGround ISurrenderAll IllBeASunbeam IllGoWhereYouWantMeToGo IsYourAllOnTheAltar JesusCallsUs JesusIMyCrossHaveTaken MayTheMindOfChristMySavior MoreAboutJesus MustJesusBearTheCrossAlone NearerStillNearer OJesusIHavePromised OLoveThatWiltNotLetMeGo OMasterLetMeWalkWithThee OToBeLikeThee OnwardChristianSoldiers OpenMyEyes SoldiersOfChristArise SoundTheBattleCry StandUpStandUpForJesus SteppingInTheLight TakeTimeToBeHoly TrustAndObey VictoryThroughGrace YieldNotToTemptation',
};
/** Slips in the source text, as [found, should be]; and verses of doubtful date left off. */
export const FIXES = {
  FaithIsTheVictory: [['glor-ious', 'glo-ri-ous']], HoldTheFort: [['com-rad-es', 'com-rades'], ['co-mes', 'comes']],
  SinceJesusCameIntoMyHeart: [['wan-der-ing', 'wan-d’ring']], JesusSaviorPilotMe: [['Bois-ter-ous', 'Bois-t’rous']],
  JesusWhatAFriendForSinners: [['o-ver-takes', 'o’er-takes']], LeadMeToCalvary: [['Geth-se-mane', 'Geth-sem-a-ne']],
};
export const KEEP = { HereIsLove: 2 };
