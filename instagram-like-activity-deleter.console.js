/**
 * Instagram Like Activity Deleter
 *
 * Selects up to 10 liked posts at a time and:
 *   1. Clicks Select
 *   2. Selects 10 posts
 *   3. Clicks the PAGE-LEVEL Unlike button
 *   4. Clicks the CONFIRMATION Unlike button
 *   5. Waits for Select to return
 *   6. Repeats
 *
 * IMPORTANT:
 * Review this code before running it.
 */

;(() => {

    const OPTIONS = Object.freeze({
        batchSize: 10,

        // Delay between checkbox clicks
        checkboxDelayMs: 300,

        // Delay after major UI actions
        actionDelayMs: 1000,

        // How long to wait for Instagram to return to Select
        stateTimeoutMs: 30000,

        // Polling interval
        pollIntervalMs: 500,

        // Safety limit. Change to Infinity if desired.
        maxBatches: Infinity,

        // Set true to perform selection but NOT click Unlike.
        dryRun: false,
    });


    const sleep = ms =>
        new Promise(resolve => setTimeout(resolve, ms));


    function isVisible(element) {
        if (!element)
            return false;

        const rect = element.getBoundingClientRect();

        if (rect.width <= 0 || rect.height <= 0)
            return false;

        const style = getComputedStyle(element);

        return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0'
        );
    }


    function label(element) {
        return (
            element.getAttribute('aria-label') ??
            element.textContent ??
            ''
        ).trim();
    }


    function getVisibleSelect() {
        return [
            ...document.querySelectorAll(
                'button,[role="button"],div'
            )
        ]
            .filter(element =>
                isVisible(element) &&
                label(element) === 'Select'
            )
            .at(-1) ?? null;
    }


    function getVisibleCheckboxes() {
        return [
            ...document.querySelectorAll(
                '[aria-label="Toggle checkbox"]'
            )
        ].filter(isVisible);
    }


    function getPageUnlike() {
        /*
         * IMPORTANT:
         *
         * This specifically targets the page-level
         * DIV[role="button"][aria-label="Unlike"].
         *
         * It deliberately does NOT target the confirmation
         * <button>Unlike</button>.
         */

        return [
            ...document.querySelectorAll(
                '[role="button"][aria-label="Unlike"]'
            )
        ]
            .filter(isVisible)
            .at(-1) ?? null;
    }


    function getConfirmationUnlike() {
        /*
         * The confirmation dialog uses a real BUTTON
         * whose text is "Unlike".
         */

        return [
            ...document.querySelectorAll('button')
        ]
            .filter(element =>
                isVisible(element) &&
                (element.textContent ?? '').trim() === 'Unlike'
            )
            .at(-1) ?? null;
    }


    async function waitForSelect(timeoutMs) {

        const started = Date.now();

        while (Date.now() - started < timeoutMs) {

            if (getVisibleSelect())
                return true;

            await sleep(OPTIONS.pollIntervalMs);
        }

        return false;
    }


    async function waitForConfirmation(timeoutMs) {

        const started = Date.now();

        while (Date.now() - started < timeoutMs) {

            const button = getConfirmationUnlike();

            if (button)
                return button;

            await sleep(OPTIONS.pollIntervalMs);
        }

        return null;
    }


    async function run() {

        console.clear();

        console.log(
            '=== INSTAGRAM LIKE DELETER STARTING ==='
        );

        console.log(
            'Batch size:',
            OPTIONS.batchSize
        );

        console.log(
            'Dry run:',
            OPTIONS.dryRun
        );


        let batchesCompleted = 0;
        let postsUnliked = 0;


        while (
            batchesCompleted < OPTIONS.maxBatches
        ) {

            console.log('');
            console.log(
                `=== BATCH ${batchesCompleted + 1} ===`
            );


            // -------------------------------------------------
            // STEP 1 — Find and click Select
            // -------------------------------------------------

            const select = getVisibleSelect();

            if (!select) {

                console.log(
                    'No Select button found.'
                );

                console.log(
                    'This normally means there are no more posts,'
                    + ' or Instagram is not in the expected state.'
                );

                break;
            }

            console.log(
                '1. Clicking Select'
            );

            select.click();

            await sleep(
                OPTIONS.actionDelayMs
            );


            // -------------------------------------------------
            // STEP 2 — Select first 10 posts
            // -------------------------------------------------

            const checkboxes =
                getVisibleCheckboxes();

            console.log(
                `2. Found ${checkboxes.length} visible checkboxes`
            );


            const batch =
                checkboxes.slice(
                    0,
                    OPTIONS.batchSize
                );


            if (batch.length === 0) {

                console.log(
                    'No selectable posts remain.'
                );

                break;
            }


            for (
                let i = 0;
                i < batch.length;
                i++
            ) {

                batch[i].click();

                console.log(
                    `   Selected ${i + 1}/${batch.length}`
                );

                await sleep(
                    OPTIONS.checkboxDelayMs
                );
            }


            console.log(
                `2. Selected ${batch.length} posts`
            );


            await sleep(
                OPTIONS.actionDelayMs
            );


            // -------------------------------------------------
            // STEP 3 — Page-level Unlike
            // -------------------------------------------------

            const pageUnlike =
                getPageUnlike();


            if (!pageUnlike) {

                console.error(
                    'STOP: Page-level Unlike button not found.'
                );

                console.error(
                    'The posts have NOT been unliked by this script.'
                );

                return {
                    batchesCompleted,
                    postsUnliked,
                    stoppedBecause:
                        'page-unlike-not-found'
                };
            }


            console.log(
                '3. Clicking page-level Unlike'
            );

            pageUnlike.click();


            // -------------------------------------------------
            // STEP 4 — Confirmation dialog
            // -------------------------------------------------

            const confirmation =
                await waitForConfirmation(
                    OPTIONS.stateTimeoutMs
                );


            if (!confirmation) {

                console.error(
                    'STOP: Confirmation Unlike button did not appear.'
                );

                console.error(
                    'The confirmation step was NOT completed.'
                );

                return {
                    batchesCompleted,
                    postsUnliked,
                    stoppedBecause:
                        'confirmation-not-found'
                };
            }


            console.log(
                '4. Confirmation dialog detected'
            );


            if (OPTIONS.dryRun) {

                console.log(
                    'DRY RUN: Confirmation NOT clicked.'
                );

                return {
                    batchesCompleted,
                    postsUnliked,
                    stoppedBecause:
                        'dry-run'
                };
            }


            console.log(
                '4. Clicking confirmation Unlike'
            );

            confirmation.click();


            // -------------------------------------------------
            // STEP 5 — Wait for Select to return
            // -------------------------------------------------

            console.log(
                '5. Waiting for Instagram to return to Select...'
            );


            const returnedToSelect =
                await waitForSelect(
                    OPTIONS.stateTimeoutMs
                );


            if (!returnedToSelect) {

                console.error(
                    'STOP: Select did not return within timeout.'
                );

                console.error(
                    'The script will NOT start another batch.'
                );

                return {
                    batchesCompleted,
                    postsUnliked,
                    stoppedBecause:
                        'select-did-not-return'
                };
            }


            batchesCompleted++;
            postsUnliked += batch.length;


            console.log(
                `SUCCESS: Batch ${batchesCompleted} complete`
            );

            console.log(
                `Posts unliked this run: ${postsUnliked}`
            );


            // Small pause before beginning the next batch.
            await sleep(
                OPTIONS.actionDelayMs
            );
        }


        console.log('');
        console.log(
            '=== INSTAGRAM LIKE DELETER COMPLETE ==='
        );

        console.log(
            'Batches completed:',
            batchesCompleted
        );

        console.log(
            'Posts unliked:',
            postsUnliked
        );


        return {
            batchesCompleted,
            postsUnliked,
            stoppedBecause:
                'completed-or-limit-reached'
        };
    }


    globalThis.InstagramLikeActivityDeleter = {
        run,
    };


    console.log(
        'InstagramLikeActivityDeleter loaded.'
    );

    console.log(
        'Run with: await InstagramLikeActivityDeleter.run()'
    );

})();