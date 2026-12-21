# Graph Report - src  (2026-12-21)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 6146 nodes · 20706 edges · 172 communities (165 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 179 edges (avg confidence: 0.85)
- Token cost: 96,968 input · 2,063 output

## Graph Freshness
- Built from commit: `93ba2b88`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- X-Ray Solve Analysis
- Shared Solve Page
- Smart Cube Race
- Case Records & Cross Advisor
- Instant Replay Sheet
- Scramble Features
- Calibration Pose
- Solve Analysis Engine
- Mistake Radar
- Home & Settings
- Race Mode
- Room Race Brackets
- Replay Twin Cameras
- Session Store & Database
- Insights Panel
- Replay Pace Player
- Cadence Report
- Alg Speed Curriculum
- Scramble Verification
- Multi-Slot F2L
- Live Cube Mimic
- Sync Merge Cascade
- Lab Tools Page
- Post-Solve Actions
- Blindfold Doctor
- Account & Connection
- Friend Profile
- Case Recognition
- App Bootstrap & Training Pages
- Turn Animation
- Weak Case Bottlenecks
- SatNav Lesson
- Share Card Drawing
- Haptics
- Activity Heatmap & Charts
- Cube Sounds
- Alg Gym
- Cube Look Settings
- Backup & Export
- Coaching Analysis Pages
- Archetype & Autopsy Pages
- Case Icons
- Solve Import
- Blind Spots
- Session Switcher
- Momentum Report
- Solve Header & Voice
- Linear Regression Prediction
- Trainer View
- My Algs Learner
- Replay Stage Cube
- Reconstruction Text & Gaze
- Cloud Sync Ownership
- Canvas Effects
- Card Layout Kit
- Solves List Page
- Cube Arrows & Headless
- Smart Cube Connection
- Motion & Transitions
- Coach Tip Cards
- Orientation Prediction
- Cube Golf
- Twistris Game
- Inspection Display
- Algorithm Library View
- Race Case Table
- Live Projection
- Turn Cube Rendering
- Quests & Progression
- Cube 3D Canvas Drawing
- Pacer Page
- Solver Table Loading
- Competition Simulator
- Progress & Economy
- Time Machine
- Wake Alarm
- Cube Scene Theming
- Smart Cube Store Bus
- Experiments Page
- Cube DNA Card
- Reel Drawing
- SatNav Route Worker
- Scramble Bar & Challenge
- Cube Jiggle Effects
- Heat Cube
- Timer Input & Modals
- Duel Page
- Goal Planner
- BLD Memo Trainer
- Highlight Reel
- Cube Health
- Weakness Report
- Maze Game
- Rematch Ghost
- Vault Page
- Algorithm Integrity Tests
- Echo Game
- Race Recap
- Post-Solve Coach
- Lean Camera Turns
- Scramble Guide Tracking
- Journey Roadmap Page
- Full Solve Cache
- Piece Lookup Tables
- Stat Tile Helpers
- Play Games Hub
- Portraits Gallery
- Device Sync
- Card Cube Rendering
- Root Layout & Toasts
- Cube Color Theming
- AUF Audit
- Sound Tests
- Algorithm Identifier
- Reel Theme
- Rhythm Game
- Live Clock & TPS
- Cube.js Typings
- Contrast Checking
- Replay Ghost
- Freestyle Mode
- Daily Challenge & Leaderboard
- Wrapped Summary
- Smart Cube Flow Tests
- Lost Turn Repair
- AR Cube Tracking
- Recognition Trainer
- Alg Gym Trainer
- Canvas Recorder
- Reel Player
- Offline Support
- Pause Map & Blind Spots
- Mistake Drills
- Heart Rate Sensor
- F2L Cases Page
- Post-Solve Table
- Dual Replay
- Blindfold Doctor
- Cube Garage Comparison
- Device FX Detection
- Ground Shadow
- MAC Prompt & Memory
- Daily Plan & Streak
- Event Mix Report
- Cube Layer Drawing
- Trainer Hub Navigation
- Cold Start Analysis
- Camera Framing
- State Sync
- Session Store Tests
- Error Screens
- Replay Clock
- Gyro Home Pose
- Auto Reconnect
- FX Particle Layer
- Tilt Analysis
- Known Device Connect
- Scramble Store Tests
- Mistake Radar Card
- Share Card Types
- Trigger Heatmap
- Lookahead Icon
- Move Relay
- Gyro Log
- Update Toast
- Friendly Connect Errors
- Confetti Effect
- Double Turn Merging
- Lost Turn Time
- Offline Page
- Route Tests

## God Nodes (most connected - your core abstractions)
1. `cn()` - 364 edges
2. `useSessionStore` - 220 edges
3. `Solve` - 162 edges
4. `formatTime()` - 152 edges
5. `SmartCubeTimer()` - 122 edges
6. `useSmartCubeStore` - 88 edges
7. `solveFinalMs()` - 86 edges
8. `useSettingsStore` - 79 edges
9. `newCube()` - 76 edges
10. `AppBootstrap()` - 64 edges

## Surprising Connections (you probably didn't know these)
- `Layer` --references--> `CubeScene`  [EXTRACTED]
  src/lib/reel/cubeLayer.ts → src/lib/cube3d/scene.ts
- `SolveListProps` --references--> `Solve`  [EXTRACTED]
  src/components/sessions/SolveList.tsx → src/types/index.ts
- `SolveRow` --references--> `Solve`  [EXTRACTED]
  src/lib/db/cloudSync.ts → src/types/index.ts
- `XpInput` --references--> `Solve`  [EXTRACTED]
  src/lib/quests/quests.ts → src/types/index.ts
- `Highlight` --references--> `Solve`  [EXTRACTED]
  src/lib/reel/highlights.ts → src/types/index.ts

## Import Cycles
- 2-file cycle: `src/components/settings/SettingsPanel.tsx -> src/components/settings/SmartCubeSettings.tsx -> src/components/settings/SettingsPanel.tsx`

## Communities (172 total, 7 thin omitted)

### Community 0 - "X-Ray Solve Analysis"
Cohesion: 0.04
Nodes (103): Card(), SectionTitle(), SolvePicker(), Stat(), XrayPage(), XrayPageInner(), AlgMicroscopePanel(), SolveAlgMicroscope() (+95 more)

### Community 1 - "Shared Solve Page"
Cohesion: 0.05
Nodes (78): FAILURE_COPY, isWebKitSafari(), LoadState, SharedSolvePage(), AnalyzerEmptyState(), AnalyzerResultSkeleton(), AnalyzerView(), commitTime() (+70 more)

### Community 2 - "Smart Cube Race"
Cohesion: 0.05
Nodes (81): GestureHint(), GyroReconstructionCard(), GyroReconstructionCardProps, FinalTime(), GiveUpButton(), ManualRaceSide(), advance(), PHASE_COPY (+73 more)

### Community 3 - "Case Records & Cross Advisor"
Cohesion: 0.04
Nodes (64): RecognitionStat, CaseRecord, caseRecords(), analyzeCrossOrientations(), CrossAdvisorReport, FACE_COLOR, lengthsCache, MIN_SCRAMBLES (+56 more)

### Community 4 - "Instant Replay Sheet"
Cohesion: 0.05
Nodes (70): InstantReplaySheet(), InstantReplaySheetProps, TimedCubePlayer, fallbackCaption(), SEVERITY_STYLE, SolveReplay(), SolveReplayProps, TimedCubePlayer (+62 more)

### Community 5 - "Scramble Features"
Cohesion: 0.05
Nodes (77): timedSolve(), scrambleFeatureVector(), computeScrambleFeatures(), featureVector(), ScrambleFeatures, SCRAMBLES, buildFullSolve(), findWorkingScramble() (+69 more)

### Community 6 - "Calibration Pose"
Cohesion: 0.06
Nodes (77): CalibrationPose, easeInOut(), HOME_QUAT, POSE_MATRIX, PoseTarget(), PREVIOUS, Y_MAT, YX_MAT (+69 more)

### Community 7 - "Solve Analysis Engine"
Cohesion: 0.06
Nodes (68): analyzePhases(), analyzeSolve(), buildFindings(), buildSummary(), fail(), FailedAnalysis, findCancellations(), FindingContext (+60 more)

### Community 8 - "Mistake Radar"
Cohesion: 0.06
Nodes (68): MistakeHistory(), KIND_COLOR, aggregateMistakes(), analyzeMistakes(), extraLooks(), t(), BREAK_MIN_MOVES, brokenEpisodes() (+60 more)

### Community 9 - "Home & Settings"
Cohesion: 0.05
Nodes (59): Home(), HomeInner(), PANE_ORDER, PaneId, useTimerMode(), OnlinePresenceBadge(), COPY, SaveErrorBanner() (+51 more)

### Community 10 - "Race Mode"
Cohesion: 0.06
Nodes (62): onToggleVisible(), Focus, FOCUS, RaceResult(), CodeBox(), quickConnectAvailable, RaceLeaderboardPanel(), toggle() (+54 more)

### Community 11 - "Room Race Brackets"
Cohesion: 0.06
Nodes (52): BracketView(), LiveRoom(), MyHeat(), RacerTile(), RoomRace(), useNow(), Bracket, buildBracket() (+44 more)

### Community 12 - "Replay Twin Cameras"
Cohesion: 0.06
Nodes (55): cameraFor(), GRIP, ReplayGhostTwin(), cameraFor(), prefersReducedMotion(), ReplayGyroTwin(), REPLAY_LATITUDE_LIMIT, useReplayCamera() (+47 more)

### Community 13 - "Session Store & Database"
Cohesion: 0.06
Nodes (60): SmartCubeFlow, GarageCube, db, ensureDefaultSession(), newId(), lateStartRepairPending(), markLateStartRepairDone(), repairLateStart() (+52 more)

### Community 14 - "Insights Panel"
Cohesion: 0.06
Nodes (55): ConsistencyCard(), pct(), FaceSpeedFingerprintCard(), InsightsPanel(), Section(), PBHistory(), ShareCardButton(), onShare() (+47 more)

### Community 15 - "Replay Pace Player"
Cohesion: 0.06
Nodes (60): ReplayPaceCurve(), CUE_TONE, leavesFor(), prefersReducedMotion(), readRealPauses(), readStageFlag(), SPEEDS, TimedCubePlayer() (+52 more)

### Community 16 - "Cadence Report"
Cohesion: 0.06
Nodes (52): CadencePage(), TrendStrip(), heat(), cadenceForSolve(), CadenceReport, cadenceReport(), CadenceSolve, consistencyScore() (+44 more)

### Community 17 - "Alg Speed Curriculum"
Cohesion: 0.06
Nodes (48): AlgSpeedPage(), secs(), VERDICT, GymProps, BlockResult, CurriculumSession(), begin(), next() (+40 more)

### Community 18 - "Scramble Verification"
Cohesion: 0.05
Nodes (37): AnalyzeInput, AnalyzeResult, CrossDrillInput, CrossDrillOutcome, ALL_FACES, computeCorrectiveMoves(), isIdentity(), isScrambleComplete() (+29 more)

### Community 19 - "Multi-Slot F2L"
Cohesion: 0.05
Nodes (51): solved, unsolvedPair(), analyzeMultiSlot(), f2lInsertionEvents(), groupInsertions(), InsertionEvent, MIN_EVENTS, MultiSlotReport (+43 more)

### Community 20 - "Live Cube Mimic"
Cohesion: 0.07
Nodes (52): PROGRESS_MIN_SIZE, useProgressFills(), LiveCubeMimic(), TurnTick(), YELLOW_UP, Camera, EDGE_CLASS, FaceName (+44 more)

### Community 21 - "Sync Merge Cascade"
Cohesion: 0.06
Nodes (38): CubeTimerDB, local, Stamped, CascadeOutcome, cascadeSolve(), contentKey(), Keyer, makeKeyer() (+30 more)

### Community 22 - "Lab Tools Page"
Cohesion: 0.07
Nodes (48): BY_CATEGORY, CATEGORIES, CategorySection(), GRID_TOOLS, LabCategory, LabPage(), PRACTICE_HANDLERS, secs() (+40 more)

### Community 23 - "Post-Solve Actions"
Cohesion: 0.06
Nodes (49): GhostPaceBar(), LiveAura(), LiveSessionCoach(), wallNow(), NoteEditor(), PostSolveActions(), stopTouch, QuickDelete() (+41 more)

### Community 24 - "Blindfold Doctor"
Cohesion: 0.07
Nodes (51): Attempt, BldDoctor(), newAttempt(), setP(), start(), BldPage(), COLOR_HEX, Phase (+43 more)

### Community 25 - "Account & Connection"
Cohesion: 0.07
Nodes (43): AccountDataDialog(), AccountDataPrompt(), ConnectionPill(), SyncedSessionNotice(), wasDismissed(), AccountPanel(), onSubmit(), Mode (+35 more)

### Community 26 - "Friend Profile"
Cohesion: 0.08
Nodes (49): CompareTab(), FriendProfile(), Overview(), SolvesTab(), Stat(), t(), Tab, TABS (+41 more)

### Community 27 - "Case Recognition"
Cohesion: 0.08
Nodes (51): computeSolveCases(), pausesBetween(), split(), turnsBetween(), Snapshot, AUF, buildOllIndex(), buildPllIndex() (+43 more)

### Community 28 - "App Bootstrap & Training Pages"
Cohesion: 0.08
Nodes (41): AufPage(), secs(), StageCard(), FriendsPage(), GymPage(), InspectionPage(), Stat(), RacePage() (+33 more)

### Community 29 - "Turn Animation"
Cohesion: 0.07
Nodes (53): enqueueTurn(), FIRST_TURN_MS, MAX_TURN_MS, MIN_TURN_MS, prefersReducedMotion(), QueuedTurn, RUSH_TURN_MS, SLICE_HOLD_MS (+45 more)

### Community 30 - "Weak Case Bottlenecks"
Cohesion: 0.08
Nodes (39): MIN_CASE_OCCURRENCES, peekWeakCases(), WEAK_CASE_RATIO, weakCasesFor(), weakCasesFromOccurrences(), weakSet(), analyzeBottlenecks(), BottleneckKind (+31 more)

### Community 31 - "SatNav Lesson"
Cohesion: 0.09
Nodes (39): SatNav(), SatNavPage(), Leg, legKey(), SatNavLesson(), Style, StageBar(), STAGES (+31 more)

### Community 32 - "Share Card Drawing"
Cohesion: 0.12
Nodes (50): onShare(), brandMark(), caps(), createCard(), emblem(), fitText(), font(), footer() (+42 more)

### Community 33 - "Haptics"
Cohesion: 0.08
Nodes (43): onTurn(), HapticsSettings(), choose(), onKeyDown(), test(), noSubscribe(), useHapticsLevel(), useTurnHaptics() (+35 more)

### Community 34 - "Activity Heatmap & Charts"
Cohesion: 0.08
Nodes (40): ActivityHeatmap(), Cell, cellText(), DAY_LABELS, LEVEL_COLOR, levelFor(), prettyDate(), useDismissOutside() (+32 more)

### Community 35 - "Cube Sounds"
Cohesion: 0.07
Nodes (44): ensureEngine(), isEnabled(), useCubeSounds(), clamp(), classifyToken(), faceVoice(), FAST_TPS, generateTurnParams() (+36 more)

### Community 36 - "Alg Gym"
Cohesion: 0.07
Nodes (41): TWIST, AUF, emptyStats(), explainMiss(), GYM_CASES, recordAttempt(), setupSequence(), stepDone() (+33 more)

### Community 37 - "Cube Look Settings"
Cohesion: 0.07
Nodes (46): CubeLookSettings(), PREVIEW_MOVES, Segmented(), fillToHex(), BODY_COLORS, BODY_LABELS, BodyColor, DEFAULT_CUSTOM_COLORS (+38 more)

### Community 38 - "Backup & Export"
Cohesion: 0.09
Nodes (45): BackupPanel(), onBackup(), onCsTimerExport(), onPick(), onRestore(), Preview, BackupNudge(), wallNow() (+37 more)

### Community 39 - "Coaching Analysis Pages"
Cohesion: 0.15
Nodes (31): BottleneckPage(), secs(), CoachPage(), secs(), ColdStartPage(), COLOR_SWATCH, CrossColorPage(), EconomyPage() (+23 more)

### Community 40 - "Archetype & Autopsy Pages"
Cohesion: 0.12
Nodes (37): ArchetypeCard(), ArchetypesPage(), AutopsyPage(), FactorChart(), GapChart(), sizeWord(), ConsistencyPage(), ShareBar() (+29 more)

### Community 41 - "Case Icons"
Cohesion: 0.08
Nodes (41): ArrowLine(), B_STRIP, buildStickers(), CaseIconProps, F_STRIP, inset(), L_STRIP, R_STRIP (+33 more)

### Community 42 - "Solve Import"
Cohesion: 0.07
Nodes (37): onImportFile(), onPickCsTimerSession(), bulkDeleteSolves(), importedSolve(), ImportRow, planImport(), solveFingerprint(), exported() (+29 more)

### Community 43 - "Blind Spots"
Cohesion: 0.08
Nodes (40): METRICS, avgOf(), BlindSpotInsight, BlindSpotReport, buildBlindSpots(), cellLabel(), CORNER_SPOT_LABEL, cornerSpot() (+32 more)

### Community 44 - "Session Switcher"
Cohesion: 0.06
Nodes (23): lastUsed(), Pending, SessionSwitcher(), close(), countOf(), row(), run(), tidyUp() (+15 more)

### Community 45 - "Momentum Report"
Cohesion: 0.09
Nodes (38): ICON, TONE, buildMomentum(), MIN_PAIRS, MomentumReport, pct(), relativeSittings(), RelSolve (+30 more)

### Community 46 - "Solve Header & Voice"
Cohesion: 0.09
Nodes (36): BatteryBadge(), SolveHeader(), SolveHeaderProps, useScrambleVoice(), useVoiceCoach(), VoiceCoachInput, advancePhaseTracker(), createPhaseTracker() (+28 more)

### Community 47 - "Linear Regression Prediction"
Cohesion: 0.10
Nodes (39): fitLinearRegression(), normalCdf(), predict(), probabilityBelow(), RegressionFit, solveLinearSystem(), BASELINE_WINDOW, cachePredictionModel() (+31 more)

### Community 48 - "Trainer View"
Cohesion: 0.08
Nodes (23): CubeViewer, PHASE_COLOR, Stat(), TrainerView(), getSnapshot(), subscribe(), useCoarsePointer(), FlowRuleOutcome (+15 more)

### Community 49 - "My Algs Learner"
Cohesion: 0.13
Nodes (35): CaseRow(), applyAlg(), MyAlgsPage(), hasYours(), LearnedAlgNotice(), useAlgLearner(), s2(), YourAlgs() (+27 more)

### Community 50 - "Replay Stage Cube"
Cohesion: 0.08
Nodes (34): ReplayStageCube(), StageClock, turnScreenMs(), Lean, BIG_PAUSE_MS, DIP_HALF_MS, DIP_RATE, directorAt() (+26 more)

### Community 51 - "Reconstruction Text & Gaze"
Cohesion: 0.08
Nodes (37): crossBottomGrip(), FRONT_ORDER, ReconStep, Reconstruction, reconstruction(), secs(), analyzeGaze(), crossEdgeLocations() (+29 more)

### Community 52 - "Cloud Sync Ownership"
Cohesion: 0.08
Nodes (41): check(), checkDataOwnership(), chunkBySize(), cloudHasMoreSolves(), DataOwnerMismatchError, DataOwnership, decideOwnership(), DeletionRow (+33 more)

### Community 53 - "Canvas Effects"
Cohesion: 0.10
Nodes (41): drawGroundShadow(), clamp01(), easeInOut(), easeOut(), easeOutBack(), roundRectPath(), textWidth(), CONFETTI (+33 more)

### Community 54 - "Card Layout Kit"
Cohesion: 0.10
Nodes (34): Card, FitStyle, grain(), SparkOptions, TextStyle, BarSegment, barSegments(), Box (+26 more)

### Community 55 - "Solves List Page"
Cohesion: 0.10
Nodes (30): NO_CASES, PillSelect(), SolvesPage(), SORTS, built, saved(), { scramble, moves }, IdleScheduler (+22 more)

### Community 56 - "Cube Arrows & Headless"
Cohesion: 0.08
Nodes (32): View, Cube3DProps, TurnState, TurnView, ArrowMesh, arrowMesh(), ArrowSpec, arrowSpec() (+24 more)

### Community 57 - "Smart Cube Connection"
Cohesion: 0.12
Nodes (36): after(), GyroRow(), ConnectControls(), ConnectSteps(), SlowHints(), STOPPED_COPY, BatteryBar(), ConnectedMoment() (+28 more)

### Community 58 - "Motion & Transitions"
Cohesion: 0.11
Nodes (25): MOVE_LABEL_MS, MoveLabel(), dragOffset(), exitDelayMs(), nextTabMotion(), SHEET_EXIT_MS, shouldDismissDrag(), TabDirection (+17 more)

### Community 59 - "Coach Tip Cards"
Cohesion: 0.09
Nodes (27): CoachTipCard(), EfficiencyQuadrantCard(), median(), LookaheadScoreCard(), CoachTip, computeCoachTip(), computeEfficiencyPoints(), computeFaceSpeedFingerprint() (+19 more)

### Community 60 - "Orientation Prediction"
Cohesion: 0.09
Nodes (33): Quat, expVector(), mul(), PREDICT_LEAD_MS, PREDICT_MAX_LEAD_DEG, PREDICT_STALE_MS, PredictOptions, predictOrientation() (+25 more)

### Community 61 - "Cube Golf"
Cohesion: 0.12
Nodes (34): GolfPage(), skip(), overLabel(), cubeFromAlg(), solveEfficient(), ALL_MOVES, countStrokes(), explore() (+26 more)

### Community 62 - "Twistris Game"
Cohesion: 0.13
Nodes (36): actionFor(), ARROWS, draw(), INK, Mini(), PAD_LABELS, PieceGlyph(), Stat() (+28 more)

### Community 63 - "Inspection Display"
Cohesion: 0.11
Nodes (32): useSmoothedValue(), DIGIT_COLOR, FILL_COLOR, InspectionDigits(), InspectionTicks(), MARKS, InspectionRing(), INSPECTION_DANGER_AT_MS (+24 more)

### Community 64 - "Algorithm Library View"
Cohesion: 0.11
Nodes (27): AlgorithmLibrary(), AlgorithmsView(), AlgorithmsViewProps, CaseDetailSheet(), CubeViewer, now(), STATUS_COLOR, STATUS_LABEL (+19 more)

### Community 65 - "Race Case Table"
Cohesion: 0.11
Nodes (32): CycleRow(), Piece(), Result(), AlgRow(), CaseCard(), CaseIcon(), Icon(), Side() (+24 more)

### Community 66 - "Live Projection"
Cohesion: 0.11
Nodes (31): LiveProjection(), PredictionBadge(), buildProjectionModel(), entryMatches(), formatProjectedMs(), hasCachedMilestones(), isProjectableSolve(), leastSquares() (+23 more)

### Community 67 - "Turn Cube Rendering"
Cohesion: 0.09
Nodes (30): Cubie(), CubieInfo, CUBIES, easeInOut(), FACE_TRANSFORM, NORMALS, SHADE, shadeCache (+22 more)

### Community 68 - "Quests & Progression"
Cohesion: 0.13
Nodes (29): KIND_ICON, LevelRing(), QuestsPage(), useProgression(), AchievementsPanel(), analyzeCoach(), metricsFor(), SolveMetrics (+21 more)

### Community 69 - "Cube 3D Canvas Drawing"
Cohesion: 0.07
Nodes (35): assetCache, Assets, assetsFor(), BODY_FILL, BODY_RGB, clamp01(), COLOR_SLOT, CORNERS (+27 more)

### Community 70 - "Pacer Page"
Cohesion: 0.15
Nodes (27): PacerPage(), STRETCH_COLORS, PaceChip(), PaceLadderCard(), signed(), VERDICT_STYLE, PaceCall, usePersonalShape() (+19 more)

### Community 71 - "Solver Table Loading"
Cohesion: 0.09
Nodes (11): fetchSolverTablesBuffer(), sliceInt16(), sliceUint32(), MOVE_TABLE_MANIFEST, MoveTableEntry, PRUNING_TABLE_MANIFEST, PruningTableEntry, SOLVER_TABLES_URL (+3 more)

### Community 72 - "Competition Simulator"
Cohesion: 0.15
Nodes (30): CompPage(), CompSim(), confirm(), start(), CubeAttempt(), fmt(), Input, KeyboardAttempt() (+22 more)

### Community 73 - "Progress & Economy"
Cohesion: 0.11
Nodes (23): CurveChart(), PAD, PhaseMini(), ProgressPage(), buildEconomy(), EconomyReport, EconomySolve, economySolves() (+15 more)

### Community 74 - "Time Machine"
Cohesion: 0.13
Nodes (30): faceletCache, momentAt(), replayFacelets(), Rewind, ScrubPreview(), timeAgo(), TimeMachine(), TimeMachinePage() (+22 more)

### Community 75 - "Wake Alarm"
Cohesion: 0.11
Nodes (24): NO_LOG, Phase, Siren, beep(), toGrip(), WakeEntry, WakePage(), arm() (+16 more)

### Community 76 - "Cube Scene Theming"
Cohesion: 0.12
Nodes (4): Emblem, styleColor(), CubeScene, emblemTexture()

### Community 77 - "Smart Cube Store Bus"
Cohesion: 0.11
Nodes (30): BurstTimestampState, correctBurstTimestamp(), findPermittedDevice(), pickMilestones(), emitGyro(), emitRawMove, resetLatestGyro(), unsubs (+22 more)

### Community 78 - "Experiments Page"
Cohesion: 0.12
Nodes (24): CiBar(), ExperimentCard(), ExperimentsPage(), finals(), KINDS, s2(), sides(), toLocalInput() (+16 more)

### Community 79 - "Cube DNA Card"
Cohesion: 0.12
Nodes (25): CubeDnaCard(), sharePoster(), Sparkline(), polar(), polygonPoints(), RadarChart(), RINGS, canvasToBlob() (+17 more)

### Community 80 - "Reel Drawing"
Cohesion: 0.11
Nodes (29): Backdrop, backdrops, drawBackdrop(), fmtTime(), fontCache, Fonts, fontsFor(), LAYOUT_DY (+21 more)

### Community 81 - "SatNav Route Worker"
Cohesion: 0.14
Nodes (24): NavState, NavStatus, FACES, secs(), WhatIf(), addTyped(), getWorker(), pending (+16 more)

### Community 82 - "Scramble Bar & Challenge"
Cohesion: 0.11
Nodes (20): ChallengeLinkBanner(), readChallengeScramble(), ScrambleBar(), onPaste(), EventScrambleShape, generateScrambleForEvent(), SHAPE, toWide() (+12 more)

### Community 83 - "Cube Jiggle Effects"
Cohesion: 0.14
Nodes (28): ActiveTurn, StageState, buildJiggleEvents(), clamp01(), CubieRattle, JiggleEvent, JiggleKick, layerTilt() (+20 more)

### Community 84 - "Heat Cube"
Cohesion: 0.13
Nodes (22): HeatCubeCard(), MODES, rampVar(), VIEWS, Face, FACES_IN_ORDER, computeHeatCube(), countFaceTurns() (+14 more)

### Community 85 - "Timer Input & Modals"
Cohesion: 0.13
Nodes (19): focusablesIn(), useModalLayer(), Handlers, handleTimerKey(), isOwnControl(), TimerKeyEvent, useTimerInput(), isModalOpen() (+11 more)

### Community 86 - "Duel Page"
Cohesion: 0.15
Nodes (23): DuelPage(), fmt(), readHash(), subscribeHash(), Versus(), wallNow(), alignedStyle(), buildDuelCard() (+15 more)

### Community 87 - "Goal Planner"
Cohesion: 0.12
Nodes (22): GoalPage(), REACH, secs(), defaultTargetMs(), MIN_SOLVES, planGoal(), Reach, typicalSolveMs() (+14 more)

### Community 88 - "BLD Memo Trainer"
Cohesion: 0.16
Nodes (21): BldMemoTrainer(), LegendTable(), CORNER_LETTER, CORNER_SLOT_LABELS, EDGE_LETTER, EDGE_SLOT_LABELS, letterName(), LETTERS (+13 more)

### Community 89 - "Highlight Reel"
Cohesion: 0.13
Nodes (22): HighlightReel(), ReelPage(), SingleReel(), useReelCredit(), buildMontage(), CARD_MS, filmable(), FINALE_MS (+14 more)

### Community 90 - "Cube Health"
Cohesion: 0.11
Nodes (24): CubeHealthPanel(), FaceTile(), NET, STATUS_STYLE, adviceFor(), buildCubeHealthReport(), CATCH_WINDOW_MS, CubeHealthReport (+16 more)

### Community 91 - "Weakness Report"
Cohesion: 0.13
Nodes (20): Row(), secs(), WeaknessReportCard(), SolveAnalysis, add(), aggregateWeakness(), PHASE_DISPLAY_LABEL, PhaseCost (+12 more)

### Community 92 - "Maze Game"
Cohesion: 0.17
Nodes (23): draw(), fmt(), MazeGame(), MazePage(), Ball, BALL_R, Gate, GATE_COLORS (+15 more)

### Community 93 - "Rematch Ghost"
Cohesion: 0.16
Nodes (21): GhostPanel(), lane(), GhostPicker(), loadPasted(), loadShared(), Phase, Rematch(), RematchPage() (+13 more)

### Community 94 - "Vault Page"
Cohesion: 0.17
Nodes (20): KeyNet(), LockView(), doSeal(), Step(), STRENGTH_COPY, UnlockView(), VaultPage(), TurnPad() (+12 more)

### Community 95 - "Algorithm Integrity Tests"
Cohesion: 0.15
Nodes (19): STATUS_DOT, checkCaseIntegrity(), E_SLICE_EDGES, everyOrientationClass(), everyPermutationClass(), F2L_CORNERS, F2L_EDGES, firstTwoLayersSolved() (+11 more)

### Community 96 - "Echo Game"
Cohesion: 0.16
Nodes (21): EchoPage(), tint(), FACE_HEX, HOME_COLOR, KEY_FOR, PAD, PlayShell(), ECHO_TURNS (+13 more)

### Community 97 - "Race Recap"
Cohesion: 0.16
Nodes (17): RaceCaseTable(), LeadGraph(), RaceRecap(), signed(), SplitsTable(), t(), View, compareSplits() (+9 more)

### Community 98 - "Post-Solve Coach"
Cohesion: 0.11
Nodes (21): PostSolveCoachCard(), PostSolveCoachCardProps, BOTTLENECK_ADVICE, BOTTLENECK_OPENERS, CoachInput, coachInputFromPostSolveRows(), CoachPhaseStat, CoachReport (+13 more)

### Community 99 - "Lean Camera Turns"
Cohesion: 0.13
Nodes (23): LeanTurn, compose(), GRIP, HOME_Q, leanTurnsFor(), leanTurnsOf, mul3(), Q (+15 more)

### Community 100 - "Scramble Guide Tracking"
Cohesion: 0.17
Nodes (14): amountOf(), GuideView, invertTurn(), mergeTurn(), OPPOSITE, ScrambleGuide, SUFFIX, run() (+6 more)

### Community 101 - "Journey Roadmap Page"
Cohesion: 0.16
Nodes (20): day(), DRILLS, FOCUS_BLURB, JourneyPage(), Progress(), RoadChart(), s2(), Setup() (+12 more)

### Community 102 - "Full Solve Cache"
Cohesion: 0.13
Nodes (19): cache, FullSolves, loadFullSolve(), NO_ROWS, tokenOf(), useFullSolves(), share(), getFullSolve() (+11 more)

### Community 103 - "Piece Lookup Tables"
Cohesion: 0.15
Nodes (21): decodeBase64Table(), F2lPairBL_B64, F2lPairBL_SIZE, F2lPairBR_B64, F2lPairBR_SIZE, F2lPairFL_B64, F2lPairFL_SIZE, F2lPairFR_B64 (+13 more)

### Community 104 - "Stat Tile Helpers"
Cohesion: 0.09
Nodes (13): AO_NS, EVENT_LABELS, FACE_LETTERS, finalTimes(), mean(), PHASE_NAMES, phaseDurationOf(), phaseDurations() (+5 more)

### Community 105 - "Play Games Hub"
Cohesion: 0.15
Nodes (20): GAMES, PlayHub(), add(), C, EchoArt(), Face(), fill(), GolfArt() (+12 more)

### Community 106 - "Portraits Gallery"
Cohesion: 0.19
Nodes (20): ColorOf, downloadPoster(), Featured(), paint(), PHASE_NAMES, phaseColor(), Piece, PortraitsPage() (+12 more)

### Community 107 - "Device Sync"
Cohesion: 0.13
Nodes (21): CodeBox(), DeviceSyncPanel(), syncSummary(), RestoreResult, exportSyncPayload(), MergeResult, readLocalState(), decode() (+13 more)

### Community 108 - "Card Cube Rendering"
Cohesion: 0.16
Nodes (20): CardCubeOptions, COS30, CUBE_BODY, CubeFace, CubeQuad, cubeQuads(), p(), cubeSilhouette() (+12 more)

### Community 109 - "Root Layout & Toasts"
Cohesion: 0.15
Nodes (15): didone, geistMono, geistSans, metadata, RootLayout(), viewport, apply(), ThemeColorSync() (+7 more)

### Community 110 - "Cube Color Theming"
Cohesion: 0.13
Nodes (15): CUBE_BODY, CUBING_RGB, faceletForCubingColor(), hexToUnit(), MaterialLike, recolorPlayer(), ThreeLike, CAMERA_LATITUDE (+7 more)

### Community 111 - "AUF Audit"
Cohesion: 0.13
Nodes (19): AUF_STAGE_LABEL, AUF_STAGES, AufEvent, aufLabel(), AufReport, AufStage, AufStageStats, buildAufReport() (+11 more)

### Community 112 - "Sound Tests"
Cohesion: 0.10
Nodes (6): FakeAudioContext, load(), Param, param(), settings, Voice

### Community 113 - "Algorithm Identifier"
Cohesion: 0.13
Nodes (15): AlgIdentifier(), AlgIdPage(), COLOR_HEX, KIND_LABEL, Phase, AlgIdentity, AlgIdState, SavedAlg (+7 more)

### Community 114 - "Reel Theme"
Cohesion: 0.19
Nodes (17): SERVER, snapshot(), subscribe(), useReelTheme(), preloadCubeLayer(), channels(), contrast(), DEFAULT_MONO (+9 more)

### Community 115 - "Rhythm Game"
Cohesion: 0.19
Nodes (17): JUDGEMENT_COLOR, Phase, RhythmGamePlayer(), RhythmGamePlayerProps, applyHit(), buildRhythmTrack(), comboMultiplier(), Grade (+9 more)

### Community 116 - "Live Clock & TPS"
Cohesion: 0.16
Nodes (13): frame(), frameListeners, getZero(), LiveMoveLine(), subscribeFrame(), LiveTps(), averageTps(), computeTpsBuckets() (+5 more)

### Community 118 - "Contrast Checking"
Cohesion: 0.15
Nodes (16): ContrastCheck, contrastRatio(), declarations(), luminance(), over(), parseColor(), readThemeTokens(), blockOf() (+8 more)

### Community 119 - "Replay Ghost"
Cohesion: 0.19
Nodes (16): modelSolutions, ReplayGhostControl, ReplayGhostOption, solveModel(), useReplayGhostControl(), useReplayGhostOption(), GhostFrame, ghostFrameAt() (+8 more)

### Community 120 - "Freestyle Mode"
Cohesion: 0.21
Nodes (14): FreestylePanel(), adoptCubeAsScramble(), useFreestyle(), scrambleForState(), FREESTYLE_MIN_SOLUTION, FREESTYLE_MIN_TURNS, FREESTYLE_STILL_MS, FreestyleVerdict (+6 more)

### Community 121 - "Daily Challenge & Leaderboard"
Cohesion: 0.22
Nodes (15): DailyPracticePlanCard(), todayKey(), DailyChallengeView(), nextStreak(), todayDateKey(), DailyLeaderboard, DailyLeaderboardEntry, fetchDailyLeaderboard() (+7 more)

### Community 122 - "Wrapped Summary"
Cohesion: 0.19
Nodes (14): WrappedPage(), themeAccent(), buildWrapped(), dayKey(), mean(), periodBounds(), s2(), Slide (+6 more)

### Community 123 - "Smart Cube Flow Tests"
Cohesion: 0.12
Nodes (9): FlowRuleInputs, flowRules(), base, rules(), gyro, connectReconnectable(), connectReportingSim(), connectSim() (+1 more)

### Community 124 - "Lost Turn Repair"
Cohesion: 0.15
Nodes (13): buildLookup(), add(), cubeOf(), FACES, IDENTITY, invertAlg(), invertToken(), key() (+5 more)

### Community 125 - "AR Cube Tracking"
Cohesion: 0.20
Nodes (13): ARPage(), Bubble(), CamState, CubeAR(), NextTurn(), View, VIEWS, hueBucket() (+5 more)

### Community 126 - "Recognition Trainer"
Cohesion: 0.23
Nodes (14): CubeViewer, GROUPS, now(), RecognitionTrainer(), onNext(), onPick(), buildRecognitionQuestion(), pickRandomCase() (+6 more)

### Community 127 - "Alg Gym Trainer"
Cohesion: 0.16
Nodes (10): AlgGymInner(), Phase, Result, secs(), avg(), caseAverageMs(), GymCase, pickNextCase() (+2 more)

### Community 128 - "Canvas Recorder"
Cohesion: 0.18
Nodes (11): CanvasRecorder(), CanvasRecorderProps, Mode, pickFormat(), SoundCue, pickRecordFormat(), RECORD_MIME_CANDIDATES, RecordFormat (+3 more)

### Community 129 - "Reel Player"
Cohesion: 0.24
Nodes (14): rampAllowed(), ReelPlayer(), ReelPlayerProps, MontageSegment, reelSoundtrack(), fromReelMs(), Ramp, RAMP_SPEED (+6 more)

### Community 130 - "Offline Support"
Cohesion: 0.20
Nodes (13): ago(), OfflinePanel(), OFFLINE_EXTRAS, OFFLINE_ROUTES, ConnectionInfo, initOffline(), OfflineState, readWarmedAt() (+5 more)

### Community 131 - "Pause Map & Blind Spots"
Cohesion: 0.18
Nodes (14): BlindSpotsPage(), Cell(), heat(), secs(), HandoffRow(), PauseMapCard(), secs(), VERDICT (+6 more)

### Community 132 - "Mistake Drills"
Cohesion: 0.19
Nodes (14): drillStatus(), GOAL_TEXT, MistakeDrillsPage(), Phase, Runner(), s2(), wallNow(), KIND_LABEL (+6 more)

### Community 133 - "Heart Rate Sensor"
Cohesion: 0.22
Nodes (9): EventTagSelector(), HeartRateWidget(), HeartRateState, useHeartRateStore, HeartRateMeasurement, parseHeartRateMeasurement(), HeartRateSample, HeartRateSummary (+1 more)

### Community 134 - "F2L Cases Page"
Cohesion: 0.20
Nodes (14): CaseRow(), CasesPage(), CasesPageInner(), GROUPS, Icon(), secs(), SortKey, SORTS (+6 more)

### Community 135 - "Post-Solve Table"
Cohesion: 0.24
Nodes (14): CrossAdvisorLine(), CrossEfficiencyLine(), CrossGlyph(), cubeAt(), F2lEfficiencyLine(), PostSolveTable(), RecognitionLine(), RowView (+6 more)

### Community 136 - "Dual Replay"
Cohesion: 0.18
Nodes (9): DualReplay(), moveCount(), ReplayCube, ReplayCubeHandle, solveLabel(), TwistyPlayerInstance, movesPerSecond(), relativeTempoScales() (+1 more)

### Community 137 - "Blindfold Doctor"
Cohesion: 0.23
Nodes (14): BldChunk, BldPiece, CHUNK_PAUSE_MS, cornerSolved(), diagnoseBld(), check(), snap(), edgeSolved() (+6 more)

### Community 138 - "Cube Garage Comparison"
Cohesion: 0.27
Nodes (12): garageNotes(), GarageReport, garageReport(), median(), MIN_SOLVES_TO_COMPARE, pct(), A, B (+4 more)

### Community 139 - "Device FX Detection"
Cohesion: 0.28
Nodes (10): ClientEnv(), applyDeviceFxDefault(), detectBrowserEnv(), defaultFxLevelFor(), DeviceFxLevel, DeviceSignals, firstRunFxLevel(), hasSavedFxChoice() (+2 more)

### Community 140 - "Ground Shadow"
Cohesion: 0.23
Nodes (8): GroundShadow, NO_SHADOW_SHIFT, shadowFromMatrix(), clamp(), grow(), shadowTransform(), SIGNS, splitCamera()

### Community 141 - "MAC Prompt & Memory"
Cohesion: 0.23
Nodes (6): MacForm(), MacPromptDialog(), normalizeMac(), readLastCube(), fakeStorage(), writeLastCube()

### Community 142 - "Daily Plan & Streak"
Cohesion: 0.31
Nodes (9): activeStreak(), dateKeyFor(), yesterdayDateKey(), buildDailyPlan(), DailyPlanInput, PlanItem, scored(), base (+1 more)

### Community 143 - "Event Mix Report"
Cohesion: 0.26
Nodes (9): buildEventMix(), EventMixReport, EventStat, groupEventStats(), MIN_PER_GROUP, PUZZLE_LABEL, secs(), summarizeEventMix() (+1 more)

### Community 144 - "Cube Layer Drawing"
Cohesion: 0.17
Nodes (11): CubeLook, CAMERA, CAMERA_T, CUBE_LAYER_PX, CUBE_LAYER_SCALE, CubeLayerFrame, drawCubeLayer(), GRIP (+3 more)

### Community 145 - "Trainer Hub Navigation"
Cohesion: 0.24
Nodes (9): Mode, MODE_BLURB, MODES, RaceLink(), TrainerHub(), TrainerHubProps, PlanTarget, NavigationState (+1 more)

### Community 146 - "Cold Start Analysis"
Cohesion: 0.30
Nodes (9): analyzeColdStart(), classifyGaps(), COLD_WINDOW, ColdStartReport, GapClassification, MIN_SAMPLES, summarizeColdStart(), makeSolve() (+1 more)

### Community 147 - "Camera Framing"
Cohesion: 0.26
Nodes (9): CUBE_HALF, cubePoints(), fitDistance(), dot(), take(), FitInput, rotate(), base (+1 more)

### Community 148 - "State Sync"
Cohesion: 0.27
Nodes (10): CENTERS, distrust(), newStateSync(), onReport(), onTurn(), settle(), StateSync, after() (+2 more)

### Community 149 - "Session Store Tests"
Cohesion: 0.20
Nodes (9): calls, hooks, record(), reinit(), rows, s1, sessionRows, settings (+1 more)

### Community 150 - "Error Screens"
Cohesion: 0.27
Nodes (6): Error(), GlobalError(), BackupState, ErrorScreen(), download(), PAINT_SETTINGS_SCRIPT

### Community 152 - "Gyro Home Pose"
Cohesion: 0.25
Nodes (8): decideGyroHome(), GYRO_FRAME_PERSIST_MS, GyroHomeDecision, GyroHomeInput, STILL_HOLD_MS, STILL_MAX_DRIFT_DEG, StillnessDetector, ID

### Community 153 - "Auto Reconnect"
Cohesion: 0.35
Nodes (9): EARLY_ATTEMPT_MIN_GAP_MS, hiddenTooLong(), RECONNECT_BACKOFF_MS, RECONNECT_HIDDEN_LIMIT_MS, RECONNECT_STEADY_MS, RECONNECT_WINDOW_MS, reconnectDelay(), reconnectTimeline() (+1 more)

### Community 154 - "FX Particle Layer"
Cohesion: 0.27
Nodes (9): cssVar(), FxLayer(), KONAMI, palette(), Particle, Ring, Shard, Spark (+1 more)

### Community 155 - "Tilt Analysis"
Cohesion: 0.27
Nodes (9): aggregateTilt(), analyzeTilt(), entriesForSolve(), MIN_SAMPLE, NEXT_PHASE, pct(), TiltEntry, TiltReport (+1 more)

### Community 156 - "Known Device Connect"
Cohesion: 0.29
Nodes (5): captureChosenDevice(), connectKnownDevice(), normalizeUuid(), pickProtocol(), withTimeout()

### Community 157 - "Scramble Store Tests"
Cohesion: 0.22
Nodes (5): Deferred, finish(), flush(), pending, solves

### Community 158 - "Mistake Radar Card"
Cohesion: 0.33
Nodes (4): MistakeRadarCard(), ScoreRing(), markerSpan(), MistakeKind

### Community 159 - "Share Card Types"
Cohesion: 0.25
Nodes (9): PhaseShare, CardFormat, DnaCardOptions, DnaTimelineOptions, ShareCardOptions, StatsPlanInput, DnaAxis, DnaSnapshot (+1 more)

### Community 160 - "Trigger Heatmap"
Cohesion: 0.46
Nodes (6): colorFor(), TriggerHeatmapCard(), TriggerRow(), computeTriggerStats(), FACE_TURNS, TriggerStat

### Community 161 - "Lookahead Icon"
Cohesion: 0.39
Nodes (7): CubeLookaheadIcon(), D_DISPLAY_INDICES, Face(), FACE_BLOCK_START, FaceGrid(), Sticker(), StickerProps

### Community 162 - "Move Relay"
Cohesion: 0.43
Nodes (5): applyRemoteMove(), firstChangedIndex(), isMoveToken(), RelayedMove, relay()

### Community 163 - "Gyro Log"
Cohesion: 0.48
Nodes (5): appendGyroSample(), GYRO_LOG_CAP, fill(), sample(), thinGyroLog()

### Community 164 - "Update Toast"
Cohesion: 0.60
Nodes (5): serverPhase(), subscribePhase(), UpdateToast(), getFxPhase(), subscribeFx()

### Community 165 - "Friendly Connect Errors"
Cohesion: 0.70
Nodes (3): describeConnectError(), friendlyConnectError(), REWORDINGS

### Community 166 - "Confetti Effect"
Cohesion: 0.40
Nodes (3): COLORS, fireConfetti(), Particle

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `SatNav Lesson` to `X-Ray Solve Analysis`, `Shared Solve Page`, `Smart Cube Race`, `Instant Replay Sheet`, `Home & Settings`, `Race Mode`, `Room Race Brackets`, `Session Store & Database`, `Insights Panel`, `Replay Pace Player`, `Alg Speed Curriculum`, `Live Cube Mimic`, `Lab Tools Page`, `Post-Solve Actions`, `Blindfold Doctor`, `Account & Connection`, `Friend Profile`, `App Bootstrap & Training Pages`, `Haptics`, `Activity Heatmap & Charts`, `Cube Look Settings`, `Coaching Analysis Pages`, `Archetype & Autopsy Pages`, `Blind Spots`, `Session Switcher`, `Momentum Report`, `Solve Header & Voice`, `Trainer View`, `My Algs Learner`, `Solves List Page`, `Smart Cube Connection`, `Cube Golf`, `Inspection Display`, `Algorithm Library View`, `Race Case Table`, `Live Projection`, `Quests & Progression`, `Pacer Page`, `Competition Simulator`, `Progress & Economy`, `Time Machine`, `Wake Alarm`, `Experiments Page`, `Cube DNA Card`, `SatNav Route Worker`, `Scramble Bar & Challenge`, `Heat Cube`, `Duel Page`, `Goal Planner`, `BLD Memo Trainer`, `Highlight Reel`, `Cube Health`, `Rematch Ghost`, `Vault Page`, `Algorithm Integrity Tests`, `Echo Game`, `Race Recap`, `Journey Roadmap Page`, `Portraits Gallery`, `Device Sync`, `Cube Color Theming`, `Algorithm Identifier`, `Rhythm Game`, `Live Clock & TPS`, `Daily Challenge & Leaderboard`, `Wrapped Summary`, `AR Cube Tracking`, `Recognition Trainer`, `Alg Gym Trainer`, `Canvas Recorder`, `Pause Map & Blind Spots`, `Mistake Drills`, `Heart Rate Sensor`, `F2L Cases Page`, `Post-Solve Table`, `Dual Replay`, `Trainer Hub Navigation`, `Mistake Radar Card`, `Trigger Heatmap`?**
  _High betweenness centrality (0.102) - this node is a cross-community bridge._
- **Should `X-Ray Solve Analysis` be split into smaller, more focused modules?**
  _Cohesion score 0.04064516129032258 - nodes in this community are weakly interconnected._
- **Why does `Solve` connect `Friend Profile` to `X-Ray Solve Analysis`, `Shared Solve Page`, `Case Records & Cross Advisor`, `Instant Replay Sheet`, `Scramble Features`, `Mistake Radar`, `Session Store & Database`, `Insights Panel`, `Cadence Report`, `Alg Speed Curriculum`, `Multi-Slot F2L`, `Post-Solve Actions`, `Account & Connection`, `App Bootstrap & Training Pages`, `Weak Case Bottlenecks`, `Activity Heatmap & Charts`, `Solve Import`, `Session Switcher`, `Momentum Report`, `Linear Regression Prediction`, `Reconstruction Text & Gaze`, `Cloud Sync Ownership`, `Solves List Page`, `Coach Tip Cards`, `Live Projection`, `Quests & Progression`, `Progress & Economy`, `Experiments Page`, `Cube DNA Card`, `Heat Cube`, `Duel Page`, `Highlight Reel`, `Weakness Report`, `Rematch Ghost`, `Race Recap`, `Journey Roadmap Page`, `Full Solve Cache`, `Stat Tile Helpers`, `Portraits Gallery`, `Live Clock & TPS`, `Replay Ghost`, `Wrapped Summary`, `Post-Solve Table`, `Dual Replay`, `Cube Garage Comparison`, `Event Mix Report`, `Cold Start Analysis`, `Session Store Tests`, `Tilt Analysis`, `Trigger Heatmap`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `Shared Solve Page` be split into smaller, more focused modules?**
  _Cohesion score 0.0475396163469558 - nodes in this community are weakly interconnected._
- **Why does `formatTime()` connect `Shared Solve Page` to `X-Ray Solve Analysis`, `Smart Cube Race`, `Instant Replay Sheet`, `Home & Settings`, `Race Mode`, `Room Race Brackets`, `Session Store & Database`, `Insights Panel`, `Replay Pace Player`, `Post-Solve Actions`, `Blindfold Doctor`, `Account & Connection`, `Friend Profile`, `App Bootstrap & Training Pages`, `Share Card Drawing`, `Activity Heatmap & Charts`, `Trainer View`, `Solves List Page`, `Coach Tip Cards`, `Algorithm Library View`, `Race Case Table`, `Live Projection`, `Pacer Page`, `Competition Simulator`, `Wake Alarm`, `SatNav Route Worker`, `Highlight Reel`, `Rematch Ghost`, `Race Recap`, `Stat Tile Helpers`, `Portraits Gallery`, `Daily Challenge & Leaderboard`, `Post-Solve Table`, `Dual Replay`, `Daily Plan & Streak`, `Mistake Radar Card`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `Smart Cube Race` be split into smaller, more focused modules?**
  _Cohesion score 0.04706082229018009 - nodes in this community are weakly interconnected._
- **Should `Case Records & Cross Advisor` be split into smaller, more focused modules?**
  _Cohesion score 0.04321340186560061 - nodes in this community are weakly interconnected._