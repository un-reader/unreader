let game = null;
        let inputResolver = null;
        let inputType = null;
        let shootStartTime = null;
        let gameSaveData = null;
        let actionsSinceLastSave = 0;

        // Check if there's a saved game on page load
        window.addEventListener('load', () => {
            const saved = localStorage.getItem('oregontrail-save');
            if (saved) {
                document.getElementById('loadBtn').style.display = 'inline-block';
            }
        });

        function startNewGame() {
            actionsSinceLastSave = 0;
            document.getElementById('homePage').style.display = 'none';
            document.getElementById('gameModal').classList.add('active');
            document.getElementById('output').innerHTML = '';
            document.getElementById('gameOverDiv').innerHTML = '';
            gameSaveData = null;

            game = new OregonTrailGame({
                onMessage: log,
                onInput: handleInput,
                onStateChange: updateStats,
                onGameEnd: (result) => {
                    document.getElementById('shootSection').style.display = 'none';
                    const div = document.createElement('div');
                    div.className = 'game-over';
                    div.innerHTML = `<h2>GAME OVER</h2><p>${result.reason === 'success' ? 'You made it to Oregon!' : 'Better luck next time!'}</p>`;
                    document.getElementById('gameOverDiv').appendChild(div);
                    game = null;
                }
            });

            game.start().catch((err) => {
                log('Error: ' + err.message);
                game = null;
            });
        }

        function saveGame() {
            if (!game || !game.gameVariables) {
                log('\n> Cannot save: No active game');
                return;
            }
            
            gameSaveData = {
                gameVariables: game.gameVariables,
                savedAt: new Date().toLocaleString()
            };
            
            localStorage.setItem('oregontrail-save', JSON.stringify(gameSaveData));
            actionsSinceLastSave = 0;
            log('\n> Game saved successfully!');
            document.getElementById('loadBtn').style.display = 'inline-block';
        }

        function loadGame() {
            const saved = localStorage.getItem('oregontrail-save');
            if (!saved) {
                log('No saved game found.');
                return;
            }

            actionsSinceLastSave = 0;
            document.getElementById('homePage').style.display = 'none';
            document.getElementById('gameModal').classList.add('active');
            document.getElementById('output').innerHTML = '';
            document.getElementById('gameOverDiv').innerHTML = '';

            gameSaveData = JSON.parse(saved);
            log('> Game loaded! (from ' + gameSaveData.savedAt + ')\n');

            // Create new game and restore state
            game = new OregonTrailGame({
                onMessage: log,
                onInput: handleInput,
                onStateChange: updateStats,
                onGameEnd: (result) => {
                    document.getElementById('shootSection').style.display = 'none';
                    const div = document.createElement('div');
                    div.className = 'game-over';
                    div.innerHTML = `<h2>GAME OVER</h2><p>${result.reason === 'success' ? 'You made it to Oregon!' : 'Better luck next time!'}</p>`;
                    document.getElementById('gameOverDiv').appendChild(div);
                    game = null;
                }
            });

            // Restore saved game state and resume
            game.gameVariables = gameSaveData.gameVariables;
            updateStats(game.gameVariables);
            log('> Game loaded! Ready to continue your journey!\n');
            game.resume().catch((err) => {
                log('Error: ' + err.message);
                game = null;
            });
        }

        function closeGame() {
            if (game && actionsSinceLastSave > 3) {
                document.getElementById('confirmCloseModal').classList.add('active');
            } else {
                closeModal();
            }
        }

        function confirmClose() {
            game = null;
            document.getElementById('confirmCloseModal').classList.remove('active');
            closeModal();
        }

        function cancelClose() {
            document.getElementById('confirmCloseModal').classList.remove('active');
        }

        function closeModal() {
            document.getElementById('gameModal').classList.remove('active');
            document.getElementById('homePage').style.display = 'flex';
        }

        function log(message) {
            const output = document.getElementById('output');
            const div = document.createElement('div');
            div.className = 'game-message';
            div.textContent = message;
            output.appendChild(div);
            output.scrollTop = output.scrollHeight;
        }

        function updateStats(vars) {
            document.getElementById('mileage').textContent = Math.floor(vars.mileage);
            document.getElementById('food').textContent = Math.floor(vars.food);
            document.getElementById('bullets').textContent = Math.floor(vars.ammunition);
            document.getElementById('clothing').textContent = Math.floor(vars.clothing);
            document.getElementById('supplies').textContent = Math.floor(vars.supplies);
            document.getElementById('cash').textContent = Math.floor(vars.cash);
            document.getElementById('animals').textContent = Math.floor(vars.animals);
        }

        function handleInput(prompt, type) {
            return new Promise((resolve) => {
                inputResolver = resolve;
                inputType = type;

                document.getElementById('inputField').value = '';
                document.getElementById('shootSection').style.display = 'none';
                document.getElementById('gameOverDiv').innerHTML = '';

                if (type === 'shoot') {
                    document.getElementById('shootSection').style.display = 'block';
                    shootStartTime = Date.now();
                    startShootTimer();

                    // Allow spacebar to trigger shoot
                    const spaceHandler = (e) => {
                        if (e.code === 'Space') {
                            e.preventDefault();
                            handleShoot();
                            document.removeEventListener('keydown', spaceHandler);
                        }
                    };
                    document.addEventListener('keydown', spaceHandler);
                } else {
                    document.getElementById('inputField').focus();
                }

                log(`\n> ${prompt}`);
            });
        }

        function startShootTimer() {
            let elapsed = 0;
            const timerEl = document.getElementById('timer');
            
            const interval = setInterval(() => {
                elapsed = Math.floor((Date.now() - shootStartTime) / 1000);
                const remaining = Math.max(0, 15 - elapsed);
                timerEl.textContent = remaining + 's';

                if (remaining === 0) {
                    clearInterval(interval);
                    if (inputResolver) {
                        handleShoot();
                    }
                }
            }, 100);
        }

        function handleShoot() {
            if (inputResolver && inputType === 'shoot') {
                actionsSinceLastSave += 1;
                const elapsed = Date.now() - shootStartTime;
                document.getElementById('shootSection').style.display = 'none';
                inputResolver('shoot');
                inputResolver = null;
            }
        }

        function submitInput() {
            if (!inputResolver) return;

            const input = document.getElementById('inputField').value;
            actionsSinceLastSave += 1;

            if (inputType === 'number') {
                const num = parseInt(input, 10);
                if (isNaN(num)) {
                    log('Please enter a valid number');
                    return;
                }
                log(num.toString());
                inputResolver(num.toString());
            } else {
                log(input);
                inputResolver(input);
            }

            document.getElementById('inputField').value = '';
            inputResolver = null;
        }

        // Allow Enter key to submit
        document.getElementById('inputField').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                submitInput();
            }
        });
