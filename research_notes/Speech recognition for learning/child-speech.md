# Recognizing children's short spoken answers

Research checked 29 November 2026. The linked evaluations use different age ranges, datasets, recording conditions and text-normalization rules.

## Which recordings represent learners in the four target languages?

### Takeaway

For English science tutoring, MyST contains exchanges between schoolchildren and a virtual tutor. For German, kidsTALC supplies natural speech with paired orthographic and phonetic transcripts. French and Spanish have documented child corpora with different access, age and task coverage. The benchmark's small distributable fixtures allow direct comparisons of recognizers on identical inputs. [MyST](https://aclanthology.org/2024.lrec-main.1052/) · [kidsTALC](https://www.isca-archive.org/interspeech_2022/rumberg22_interspeech.html) · [Local corpus](../../research/corpus.md)

### Cited Findings

- **English tutoring.** MyST's creators report about 400 hours across roughly 230,000 utterances and 10,500 sessions involving approximately 1,300 third-, fourth- and fifth-graders. About 100,000 utterances had transcripts in the published release. Children spoke with a virtual tutor about science, making the setting relevant to an educational app. The 2024 paper specifies CC BY-NC-SA 4.0. An earlier research agreement on the project's host places narrower limits on third-party distribution. Determine which release and agreement apply to a planned evaluation before copying excerpts. [Creators' 2024 release paper](https://aclanthology.org/2024.lrec-main.1052/) · [Earlier host agreement](https://cemantix.org/documents/bli/MyST-Corpus-Research-Agreement.pdf)
- **German spontaneous speech.** The initial kidsTALC release documents typically developing German-speaking children aged about 3½ to 11. The university's database lists 90 participants and 47 hours for that cohort, and lists additional cohorts separately. The current agreement restricts use to civil and academic research, limits redistribution to illustrative academic uses, and restricts distributing systems developed with the data. The lab accepts project-specific access requests. [University cohort table](https://www.leibnizlab-communication.uni-hannover.de/forschung/projekte/talc/kidstalc-datenbank) · [End-user agreement](https://www.tnt.uni-hannover.de/project/talc/Enduseragreement_TALC.pdf)
- **French and Spanish.** ELRA documents a French Speecon child subset of 50 speakers recorded in a children's room through four microphone channels. Its US Spanish Speecon entry also documents 50 child speakers. US Spanish recordings address a specific variety. ELRA distinguishes evaluation and other licenses in its purchase conditions. A catalogue entry does not establish the right to host recordings on a public website. [ELRA's French corpus description](https://www.elra.info/media/filer_public/2013/09/06/v9n4.pdf) · [US Spanish corpus](https://catalogue.elda.org/en-us/repository/browse/ELRA-S0211/) · [ELRA license categories](https://www.elra.info/catalogues/elra-catalogue/purchase-from-elra-catalogue/)
- **Multilingual child phonetics.** In 2026, the TinyVox authors described over half a million IPA-transcribed vocalizations from 560 children aged six months to eight years, across English, French, Portuguese, German and Spanish. Its 57-phoneme inventory and supplied splits suit phoneme recognition. The authors list CC BY-NC-SA 3.0, TalkBank ground rules and source-corpus attribution. They explicitly exclude commercial development and deployment of models trained on these recordings. [Authors' dataset, documentation and usage conditions](https://github.com/MarvinLvn/tinyvox) · [Research paper](https://arxiv.org/abs/2603.05213)

### Inferences

- Score children in the app's intended age ranges and language varieties. Distinguish spontaneous answers from repeat-after-me speech and reading. For a future independent test, partition by speaker, keep each child's recordings on one side of every split, and document the recordings to which each model developer had access. [MyST study design](https://aclanthology.org/2024.lrec-main.1052/) · [TinyVox split documentation](https://github.com/MarvinLvn/tinyvox)
- A shared hardware/runtime test can use synthetic audio with reproducible checksums. A child-recognition claim needs measured performance on child recordings. The age-30 English digit in this release tests a natural human voice in a single, narrowly defined case. [Release corpus and source metadata](../../research/corpus.md)

### Gaps

The reviewed sources do not establish a single public, commercially reusable dataset covering spontaneous school-age answers in all four languages. We did not obtain child audio or evaluate age-specific performance. Inclusion in the catalogue is a research lead; an evaluation still needs the specific access terms and a suitable held-out split.

## How should short answers, commands and silence be scored?

### Takeaway

Report faithful transcription, accepted answer formatting and command behavior as separate outcomes. Keep a spoken wrong answer intact. Show the transcript emitted on silence and include the denominator when reporting a false-alarm rate. [NIST reference scoring](https://github.com/usnistgov/SCTK/blob/master/doc/sclite.htm) · [Speech Commands evaluation design](https://arxiv.org/abs/1804.03209) · [Empty-reference scoring](https://github.com/jitsi/jiwer#usage)

### Cited Findings

- NIST's SCLITE aligns recognizer hypotheses to reference transcripts and counts substitutions, deletions and insertions. Lexical WER is the total number of these errors divided by the total number of reference words. One substitution on a one-word answer gives 100% word error for that item; insertions can make WER exceed 100%. [NIST scoring documentation](https://github.com/usnistgov/SCTK/blob/master/doc/sclite.htm)
- Warden's Speech Commands benchmark distinguishes wanted keywords, unknown words and silence. It also treats streaming operation separately so false positives and missed commands can be measured during continuous listening. Its purpose and vocabulary differ from open-ended tutoring. [Author's dataset and evaluation paper](https://arxiv.org/abs/1804.03209)
- A WER ratio on an empty reference has a zero denominator. JiWER 4 explicitly defines empty-reference behavior, including counting every recognized word as an insertion when the reference is empty. A public benchmark should state how it aggregates negative controls. [JiWER's empty-reference examples](https://github.com/jitsi/jiwer#usage)
- Koenecke and colleagues observed invented phrases or sentences in roughly 1% of their historical Whisper sample, with longer non-vocal segments associated with increased risk. That rate belongs to their corpus, population and Whisper configuration. A separate study found that non-speech signals can themselves induce text under Whisper. [Koenecke et al.](https://arxiv.org/abs/2402.08021) · [Non-speech experiments](https://arxiv.org/abs/2501.11378)

### Inferences

- Preserve the first raw transcript, then publish a documented lexical normalization, per-language WER and whole-utterance matches. For short answers report the numerator and denominator, since one miss moves a tiny language slice substantially. Keep diacritics and negation meaningful. Use explicit whole-answer equivalents for number and clock formatting. A learner saying *fünf* when asked for two plus two is an ASR match if faithfully transcribed. Grading that arithmetic answer is a separate application decision. [Release prompts and accepted variants](../../site/data/corpus.json) · [NIST alignment](https://github.com/usnistgov/SCTK/blob/master/doc/sclite.htm)
- Report substitutions between the paired numbers and incorrect movement directions. In a larger command test collect separate correct accepts, false rejects, wrong command activations and abstentions. For continuous listening include false activations per listening hour. A classroom noise clip, breathing and peer speech test different failure modes from digital silence. [Speech Commands](https://arxiv.org/abs/1804.03209) · [Non-speech study](https://arxiv.org/abs/2501.11378)
- Report silence separately as the count of controls emitting nonempty text, total controls, and inserted words. A successful digital-silence result is only a measurement at that amplitude, length, language setting, VAD and decoding configuration. [JiWER definition](https://github.com/jitsi/jiwer#usage) · [Bench control](../../site/data/corpus.json)

### Gaps

One two-second zero signal gives one observation. It cannot estimate an app's background false-accept rate per hour. We have no independently rated transcripts of overlapping classroom voices, no child's false-rejection rate and no estimate of speaker-to-speaker variability. [Shipped inputs](../../research/corpus.md)

## What contemporary results offer a useful comparison?

### Takeaway

DrivenData's English child-specific release gives a recent public reference point. It reports results on child recordings with a documented normalization procedure and published model card. A multilingual runtime that works on a short adult or synthetic clip still needs its own child assessment. [Model card](https://huggingface.co/drivendata/pasketti-word) · [Organizer's challenge](https://www.drivendata.org/competitions/group/childrens-asr-competition/)

### Cited Findings

- The 2026 Pasketti word model adapts Qwen3-ASR-1.7B. Its creators report 17% overall WER on a 148-hour held-out evaluation with more than 2,300 children as young as three. They report using Whisper's English normalizer for all evaluated systems. Its release card lists BigCode OpenRAIL-M and reports testing Linux with NVIDIA GPUs. These are publisher results on that English evaluation. [DrivenData model, evaluation and runtime details](https://huggingface.co/drivendata/pasketti-word)
- DrivenData ran separate word and phonetic tracks. The competition restricted data access and instructed competitors to delete local data after the event unless a separate license allowed continued use. Publication of resulting weights grants no blanket permission to redistribute the challenge's source clips. [Challenge tracks](https://www.drivendata.org/competitions/group/childrens-asr-competition/) · [Organizer's data conditions](https://www.drivendata.org/competitions/308/)
- The 2026 IberSPEECH child-ASR reproduction repository documents 1,157 evaluated chunks, preserves normalization and decoding specifications, and directs investigators to obtain the required media and transcripts through the original CHILDES, TalkBank and PhonBank access routes. This is a concrete example of publishing reproducible experiments while retaining corpus-specific access boundaries. [Authors' reproduction specifications](https://github.com/dam-runner/iberspeech2026-child-asr-repro)

### Inferences

- Keep a publisher's held-out child WER out of the score table for our 26 local inputs. A defensible comparison requires matching the data split, model revision, decoding options, normalization and handling of empty input. If the app assesses pronunciation, include a separate human-annotated phoneme evaluation rather than inferring articulation quality from an orthographic transcript. [DrivenData](https://huggingface.co/drivendata/pasketti-word) · [BabAR / TinyVox](https://arxiv.org/abs/2603.05213)

### Gaps

The Pasketti card provides no matched physical iOS, Android or browser measurement for the four project languages. No independently transcribed child cohort was run in this project, so there is no child-specific ranking to report. [Upstream card](https://huggingface.co/drivendata/pasketti-word) · [Bench inputs](../../research/corpus.md)
