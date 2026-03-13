import React, { useState, useEffect } from 'react';
import { Award, Clock, RefreshCw, Globe, Trophy, ArrowLeft, Eye, Medal } from 'lucide-react';

const WikiFamous = () => {
  // CONFIGURATION: Replace with your Google Sheets published CSV URL
  const CURATED_QUESTIONS_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRHZJU_2GmnNo9qJyqy8e9dJqVlmtKQkOfBnpBZemiwieyiyzDBoB-RrVJ1OjtFGb_wF8QO4lq9DqOP/pub?output=csv';

  // LEADERBOARD API: Your Toolforge URL
  const LEADERBOARD_API = 'https://factorday-leaderboard.toolforge.org';
  const GAME_NAME = 'wikifamous-birthday';

  // Game state
  const [gameStarted, setGameStarted] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [articles, setArticles] = useState([]);
  const [currentPair, setCurrentPair] = useState([]);
  const [score, setScore] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [errorState, setErrorState] = useState(false);
  const [usedArticleTitles, setUsedArticleTitles] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);
  const [isCuratedMode, setIsCuratedMode] = useState(false);
  const [curatedQuestions, setCuratedQuestions] = useState([]);
  const [curatedIndex, setCuratedIndex] = useState(0);
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [curatedModeError, setCuratedModeError] = useState(null);
  const [birthdayModePlayed, setBirthdayModePlayed] = useState(false);

  // Leaderboard state
  const [playerName, setPlayerName] = useState('');
  const [showUsernamePrompt, setShowUsernamePrompt] = useState(false);
  const [currentView, setCurrentView] = useState('menu'); // 'menu', 'game', 'leaderboard'
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [podiumData, setPodiumData] = useState([]);
  const [isSubmittingScore, setIsSubmittingScore] = useState(false);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [gameStartTimestamp, setGameStartTimestamp] = useState(null);

  // Check if birthday mode has already been played
  useEffect(() => {
    const played = localStorage.getItem('wikifamous_birthday_played');
    if (played === 'true') {
      setBirthdayModePlayed(true);
    }
  }, []);

  // Available Wikipedia languages
  const languages = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
    { code: 'fr', name: 'French', nativeName: 'Français' },
    { code: 'de', name: 'German', nativeName: 'Deutsch' },
    { code: 'it', name: 'Italian', nativeName: 'Italiano' },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
    { code: 'ru', name: 'Russian', nativeName: 'Русский' },
    { code: 'ja', name: 'Japanese', nativeName: '日本語' },
    { code: 'zh', name: 'Chinese', nativeName: '中文' },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'ko', name: 'Korean', nativeName: '한국어' },
  ];

  // Parse CSV helper function
  const parseCSV = (csvText) => {
    try {
      console.log('Raw CSV data:', csvText.substring(0, 500)); // Log first 500 chars for debugging

      const lines = csvText.trim().split('\n').filter(line => line.trim() !== '');
      if (lines.length === 0) {
        throw new Error('CSV is empty');
      }

      // Handle headers - remove quotes and trim
      const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
      console.log('CSV Headers:', headers);

      const data = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim() === '') continue;

        // Split CSV line handling quoted values
        const values = [];
        let current = '';
        let inQuotes = false;

        for (let j = 0; j < line.length; j++) {
          const char = line[j];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            values.push(current.trim().replace(/"/g, ''));
            current = '';
          } else {
            current += char;
          }
        }
        values.push(current.trim().replace(/"/g, ''));

        if (values.length >= headers.length) {
          const obj = {};
          headers.forEach((header, index) => {
            obj[header] = values[index] || '';
          });
          data.push(obj);
        }
      }

      console.log('Parsed CSV data:', data);
      return data;
    } catch (error) {
      console.error('CSV parsing error:', error);
      throw error;
    }
  };

  // Split a submission with 6 articles into 3 question pairs
  const splitIntoQuestionPairs = (submission) => {
    const pairs = [];

    // Try multiple possible field name variations
    const getFieldValue = (obj, fieldNames) => {
      for (const name of fieldNames) {
        if (obj[name] && obj[name].trim() !== '') {
          return obj[name].trim();
        }
      }
      return '';
    };

    // Extract articles with various possible field names
    const articleFields = [
      ['Question 1: Article 1', 'article1_title', 'Article 1'],
      ['Question 1: Article 2', 'article2_title', 'Article 2'],
      ['Question 2: Article 1', 'article3_title', 'Article 3'],
      ['Question 2: Article 2', 'article4_title', 'Article 4'],
      ['Question 3: Article 1', 'article5_title', 'Article 5'],
      ['Question 3: Article 2', 'article6_title', 'Article 6']
    ];

    const articles = articleFields.map(fields => getFieldValue(submission, fields)).filter(a => a !== '');
    console.log('Extracted articles from submission:', articles);

    // Create pairs
    for (let i = 0; i < articles.length - 1; i += 2) {
      if (articles[i] && articles[i + 1]) {
        const pair = {
          creator_name: getFieldValue(submission, ['What is your name?', 'creator_name', 'Name']) || 'Unknown',
          article1_title: extractArticleTitle(articles[i]),
          article2_title: extractArticleTitle(articles[i + 1]),
          assigned_date: getFieldValue(submission, ['assigned_date', 'Timestamp']) || new Date().toISOString()
        };
        pairs.push(pair);
      }
    }

    console.log('Created question pairs:', pairs);
    return pairs;
  };

  // Extract article title from Wikipedia URL or return title as-is
  const extractArticleTitle = (input) => {
    if (!input) return '';
    if (input.includes('wikipedia.org/wiki/')) {
      const match = input.match(/\/wiki\/([^?#]+)/);
      if (match && match[1]) {
        const encoded = match[1];
        const decoded = decodeURIComponent(encoded);
        return decoded.replace(/_/g, ' ');
      }
    }
    let cleaned = input.replace(/_/g, ' ');
    try {
      cleaned = decodeURIComponent(cleaned);
    } catch (e) {}
    return cleaned.trim();
  };

  // Extract language code from Wikipedia URL
  const extractLanguageFromURL = (input) => {
    if (!input) return null;
    const match = input.match(/https?:\/\/([a-z]{2,3})\.(?:m\.)?wikipedia\.org/);
    if (match && match[1]) {
      return match[1];
    }
    return null;
  };

  // Leaderboard API functions
  const submitScore = async (name, finalScore) => {
    setIsSubmittingScore(true);
    try {
      const completionTime = gameStartTimestamp
        ? ((Date.now() - gameStartTimestamp) / 1000).toFixed(2)
        : null;

      // Get today's date for date-specific game name
      const getLocalDateString = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const today = getLocalDateString();
      const dailyGameName = `${GAME_NAME}-${today}`; // e.g., "wikifamous-birthday-2026-01-04"

      console.log('Submitting WikiFamous score to daily game:', dailyGameName);

      const response = await fetch(`${LEADERBOARD_API}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          game: dailyGameName,
          player: name,
          score: finalScore,
          completion_time: completionTime
        })
      });

      if (!response.ok) {
        throw new Error('Failed to submit score');
      }

      setScoreSubmitted(true);
      await fetchLeaderboard();
    } catch (error) {
      console.error('Error submitting score:', error);
      alert('Failed to submit score. Please try again.');
    } finally {
      setIsSubmittingScore(false);
    }
  };

  const fetchLeaderboard = async () => {
    try {
      // Get today's date for date-specific game name
      const getLocalDateString = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const today = getLocalDateString();
      const dailyGameName = `${GAME_NAME}-${today}`; // e.g., "wikifamous-birthday-2026-01-04"

      console.log('Fetching WikiFamous leaderboard for daily game:', dailyGameName);

      // Fetch scores for today's specific game
      const [leaderboardResponse, podiumResponse] = await Promise.all([
        fetch(`${LEADERBOARD_API}/leaderboard?game=${dailyGameName}&limit=25`),
        fetch(`${LEADERBOARD_API}/podium?game=${dailyGameName}&limit=10`)
      ]);

      if (leaderboardResponse.ok) {
        const leaderboardJson = await leaderboardResponse.json();
        console.log(`Today's (${today}) WikiFamous leaderboard entries:`, leaderboardJson.length);
        setLeaderboardData(leaderboardJson);
      } else {
        console.log('No WikiFamous leaderboard data found for today yet');
        setLeaderboardData([]);
      }

      if (podiumResponse.ok) {
        const podiumJson = await podiumResponse.json();
        console.log(`Today's (${today}) WikiFamous podium entries:`, podiumJson.length);
        setPodiumData(podiumJson);
      } else {
        console.log('No WikiFamous podium data found for today yet');
        setPodiumData([]);
      }
    } catch (error) {
      console.error('Error fetching WikiFamous leaderboard:', error);
      setLeaderboardData([]);
      setPodiumData([]);
    }
  };

  // Fetch curated questions
  const fetchCuratedQuestions = async () => {
    console.log('=== WikiFamous Data Filtering Debug ===');
    setCuratedModeError(null);

    try {
      // Add cache-busting parameter to ensure fresh data
      const cacheBuster = new Date().getTime();
      const urlWithCacheBuster = `${CURATED_QUESTIONS_URL}&cb=${cacheBuster}`;
      console.log('Fetching WikiFamous questions from URL:', urlWithCacheBuster);

      const response = await fetch(urlWithCacheBuster);

      if (!response.ok) {
        console.error('WikiFamous fetch response not OK:', response.status, response.statusText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const csvText = await response.text();
      console.log('WikiFamous raw CSV response length:', csvText.length);
      console.log('WikiFamous raw CSV first 1000 chars:', csvText.substring(0, 1000));

      if (!csvText || csvText.trim().length === 0) {
        console.error('Empty WikiFamous CSV response');
        throw new Error('Empty CSV response');
      }

      const submissions = parseCSV(csvText);
      console.log('WikiFamous raw CSV submissions:', submissions.length);
      console.log('WikiFamous raw data sample:', submissions[0]);

      if (submissions.length === 0) {
        throw new Error('No submissions found in CSV');
      }

      // Convert submissions to question pairs
      const allQuestions = [];
      submissions.forEach((submission, index) => {
        console.log(`Processing submission ${index + 1}:`, submission);
        const pairs = splitIntoQuestionPairs(submission);
        allQuestions.push(...pairs);
      });
      console.log('WikiFamous all question pairs:', allQuestions.length);

      // Get current date for filtering
      const getLocalDateString = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const today = getLocalDateString();
      console.log('Filtering for date:', today);
      console.log('Current time:', new Date().toString());

      // Filter questions by today's date with multiple date format support
      const dateFields = ['assigned_date', 'Timestamp', 'date'];
      const todaysQuestions = allQuestions.filter(pair => {
        for (const field of dateFields) {
          const dateValue = pair[field] || pair.assigned_date;
          if (dateValue) {
            console.log(`Checking ${field}: ${dateValue}`);

            // Handle different date formats
            if (dateValue.includes(today) ||
                (dateValue.includes('/') && new Date(dateValue).toISOString().startsWith(today)) ||
                (dateValue.includes('-') && dateValue.startsWith(today))) {
              console.log('✅ Date match found for pair:', pair.article1_title, 'vs', pair.article2_title);
              return true;
            }
          }
        }
        return false;
      });

      console.log('Filtered questions count:', todaysQuestions.length);

      // Select questions - use today's if available, otherwise use latest
      let selectedQuestions;
      if (todaysQuestions.length > 0) {
        selectedQuestions = todaysQuestions.slice(0, 3);
        console.log('Using today\'s questions');
      } else {
        selectedQuestions = allQuestions.slice(-3); // Take last 3 as fallback
        console.log('No today\'s questions found, using latest 3');
      }

      console.log('Final selected WikiFamous questions:', selectedQuestions);

      setCuratedQuestions(selectedQuestions);
      console.log('=== End WikiFamous Data Filtering Debug ===');
      return selectedQuestions;

    } catch (error) {
      console.error('Error fetching WikiFamous curated questions:', error);
      setCuratedModeError(error.message);

      // Try fallback without cache busting
      try {
        console.log('Attempting WikiFamous fallback fetch...');
        const fallbackResponse = await fetch(CURATED_QUESTIONS_URL);
        if (fallbackResponse.ok) {
          const csvText = await fallbackResponse.text();
          const submissions = parseCSV(csvText);
          const allQuestions = [];
          submissions.forEach((submission) => {
            const pairs = splitIntoQuestionPairs(submission);
            allQuestions.push(...pairs);
          });
          const selectedQuestions = allQuestions.slice(-3);
          setCuratedQuestions(selectedQuestions);
          console.log('Fallback successful with', selectedQuestions.length, 'questions');
          return selectedQuestions;
        }
      } catch (fallbackError) {
        console.error('WikiFamous fallback fetch also failed:', fallbackError);
      }

      // Final fallback: create sample questions
      console.log('Using sample fallback questions');
      const fallbackQuestions = [
        {
          creator_name: 'Sample',
          article1_title: 'Albert Einstein',
          article2_title: 'Isaac Newton',
          assigned_date: new Date().toISOString()
        },
        {
          creator_name: 'Sample',
          article1_title: 'Leonardo da Vinci',
          article2_title: 'Pablo Picasso',
          assigned_date: new Date().toISOString()
        },
        {
          creator_name: 'Sample',
          article1_title: 'William Shakespeare',
          article2_title: 'Mark Twain',
          assigned_date: new Date().toISOString()
        }
      ];

      setCuratedQuestions(fallbackQuestions);
      return fallbackQuestions;
    }
  };

  // Fetch article data from Wikipedia API
  const fetchArticleData = async (title, lang) => {
    try {
      const apiUrl = `https://${lang}.wikipedia.org/w/api.php`;
      const params = new URLSearchParams({
        action: 'query',
        format: 'json',
        origin: '*',
        prop: 'pageviews|extracts|pageimages',
        titles: title,
        exintro: '1',
        explaintext: '1',
        exsentences: '2',
        pithumbsize: '400',
        pvipdays: '30'
      });

      const response = await fetch(`${apiUrl}?${params}`);
      const data = await response.json();
      const pages = data.query.pages;
      const page = Object.values(pages)[0];

      if (page.missing) {
        return null;
      }

      const pageviews = page.pageviews || {};
      const viewsArray = Object.values(pageviews).filter(v => v !== null && v !== undefined);
      const totalViews = viewsArray.reduce((sum, views) => sum + views, 0);

      return {
        title: page.title,
        extract: page.extract || 'No description available.',
        views: totalViews,
        thumbnail: page.thumbnail?.source || null,
        pageid: page.pageid
      };
    } catch (error) {
      console.error('Error fetching article:', error);
      return null;
    }
  };

  // Start game function
  const startGame = async (mode = 'random') => {
    if (mode === 'curated') {
      // Check if birthday mode has already been played
      if (birthdayModePlayed) {
        alert('You have already completed the Birthday Edition! You can only play it once. Try Random Mode instead.');
        return;
      }
      setShowUsernamePrompt(true);
      return;
    }

    setIsCuratedMode(false);
    setGameStarted(true);
    setCurrentView('game');
    setScore(0);
    setRoundsPlayed(0);
    setCorrectAnswers(0);
    setGameOver(false);
    setUsedArticleTitles([]);
    setShowOnboarding(false);
    await loadNextRound();
  };

  // Start curated game with username
  const startCuratedGame = async () => {
    if (!playerName.trim()) {
      alert('Please enter a username');
      return;
    }

    setShowUsernamePrompt(false);
    setIsCuratedMode(true);
    setGameStarted(true);
    setCurrentView('game');
    setScore(0);
    setRoundsPlayed(0);
    setCorrectAnswers(0);
    setGameOver(false);
    setScoreSubmitted(false);
    setCuratedIndex(0);
    setIsLoading(true);
    setGameStartTimestamp(Date.now());

    try {
      const questions = await fetchCuratedQuestions();
      if (questions.length === 0) {
        throw new Error('No curated questions available');
      }
      await loadCuratedRound(0, questions);
    } catch (error) {
      console.error('Error starting curated game:', error);
      setCuratedModeError('Failed to load curated questions. Please try again.');
      setGameStarted(false);
      setCurrentView('menu');
      setIsLoading(false);
    }
  };

  // Load a curated round
  const loadCuratedRound = async (index, questions = curatedQuestions) => {
    if (index >= questions.length) {
      setGameOver(true);
      setIsLoading(false);

      // Mark birthday mode as played and save to localStorage
      setBirthdayModePlayed(true);
      localStorage.setItem('wikifamous_birthday_played', 'true');

      if (playerName && !scoreSubmitted) {
        await submitScore(playerName, score);
      }
      return;
    }

    setIsLoading(true);
    const question = questions[index];

    const title1 = extractArticleTitle(question.article1_title);
    const title2 = extractArticleTitle(question.article2_title);

    const lang1 = extractLanguageFromURL(question.article1_title) || selectedLanguage;
    const lang2 = extractLanguageFromURL(question.article2_title) || selectedLanguage;

    try {
      const [article1, article2] = await Promise.all([
        fetchArticleData(title1, lang1),
        fetchArticleData(title2, lang2)
      ]);

      if (!article1 || !article2) {
        console.error('Failed to load articles');
        setIsLoading(false);
        return;
      }

      setCurrentPair([article1, article2]);
      setStartTime(Date.now());
      setShowResult(false);
      setSelectedArticle(null);
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading curated round:', error);
      setIsLoading(false);
    }
  };

  // Load next round for random mode
  const loadNextRound = async () => {
    setIsLoading(true);
    try {
      const randomParams = new URLSearchParams({
        action: 'query',
        format: 'json',
        origin: '*',
        list: 'random',
        rnnamespace: '0',
        rnlimit: '10'
      });

      const randomResponse = await fetch(`https://${selectedLanguage}.wikipedia.org/w/api.php?${randomParams}`);
      const randomData = await randomResponse.json();
      const randomTitles = randomData.query.random
        .map(r => r.title)
        .filter(title => !usedArticleTitles.includes(title));

      if (randomTitles.length < 2) {
        setUsedArticleTitles([]);
      }

      const [article1, article2] = await Promise.all([
        fetchArticleData(randomTitles[0], selectedLanguage),
        fetchArticleData(randomTitles[1], selectedLanguage)
      ]);

      if (article1 && article2) {
        setCurrentPair([article1, article2]);
        setUsedArticleTitles(prev => [...prev, article1.title, article2.title]);
        setStartTime(Date.now());
        setShowResult(false);
        setSelectedArticle(null);
      }
    } catch (error) {
      console.error('Error loading articles:', error);
      setErrorState(true);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle article selection
  const handleArticleClick = (article) => {
    if (showResult || !startTime) return;

    const timeElapsed = (Date.now() - startTime) / 1000;
    const isCorrect = article.views >= currentPair.find(a => a.title !== article.title).views;

    let pointsEarned = 0;
    if (isCorrect) {
      pointsEarned = 10;
      if (timeElapsed <= 3) {
        pointsEarned += 5;
      }
      setCorrectAnswers(prev => prev + 1);
    } else {
      pointsEarned = -3;
    }

    setScore(prev => Math.max(0, prev + pointsEarned));
    setSelectedArticle(article);
    setShowResult(true);
    setRoundsPlayed(prev => prev + 1);
  };

  // Next round
  const nextRound = () => {
    if (isCuratedMode) {
      const nextIndex = curatedIndex + 1;
      setCuratedIndex(nextIndex);
      loadCuratedRound(nextIndex);
    } else {
      loadNextRound();
    }
  };

  // Calculate accuracy
  const calculateAccuracy = () => {
    if (roundsPlayed === 0) return 0;
    return Math.round((correctAnswers / roundsPlayed) * 100);
  };

  // Format number with commas
  const formatNumber = (num) => {
    return num.toLocaleString();
  };

  // Navigate to leaderboard
  const goToLeaderboard = async () => {
    await fetchLeaderboard();
    setCurrentView('leaderboard');
  };

  // Render username prompt
  const renderUsernamePrompt = () => {
    if (!showUsernamePrompt) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg p-8 max-w-md w-full border-2 border-stone-200">
          <h2 className="text-3xl text-stone-900 mb-6" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
            Enter your Wikipedia username
          </h2>
          <p className="text-stone-600 mb-8 leading-relaxed">
            Your score will be submitted to the global leaderboard after completing all questions.
          </p>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Your username"
            className="w-full px-6 py-4 border-2 border-stone-300 rounded-lg mb-6 focus:outline-none focus:border-stone-500 text-lg"
            maxLength={20}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                startCuratedGame();
              }
            }}
            style={{ fontFamily: 'Playfair Display, serif' }}
          />
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={startCuratedGame}
              className="py-4 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors text-sm uppercase tracking-wider font-medium"
              style={{ letterSpacing: '0.1em' }}
            >
              Start Game
            </button>
            <button
              onClick={() => {
                setShowUsernamePrompt(false);
                setPlayerName('');
              }}
              className="py-4 border-2 border-stone-300 text-stone-900 rounded-lg hover:border-stone-500 transition-colors text-sm uppercase tracking-wider font-medium"
              style={{ letterSpacing: '0.1em' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Render leaderboard page
  const renderLeaderboardPage = () => {
    return (
      <div className="w-full max-w-4xl mx-auto">
        <div className="mb-12">
          <button
            onClick={() => setCurrentView('menu')}
            className="inline-flex items-center text-stone-600 hover:text-stone-900 mb-8 text-sm uppercase tracking-wider font-medium"
            style={{ letterSpacing: '0.1em' }}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Menu
          </button>
          <h1 className="text-6xl text-stone-900 mb-4" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 600 }}>
            Today's Top Scores
          </h1>
          <p className="text-xs uppercase tracking-widest text-stone-500 mb-2" style={{ letterSpacing: '0.2em' }}>
            Birthday Edition
          </p>
          <p className="text-xs uppercase tracking-wider text-stone-400" style={{ letterSpacing: '0.15em' }}>
            {(() => {
              const now = new Date();
              const year = now.getFullYear();
              const month = String(now.getMonth() + 1).padStart(2, '0');
              const day = String(now.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            })()}
          </p>
        </div>

        {/* Podium - Top 3 Best Scores */}
        {podiumData.length > 0 && (
          <div className="mb-16">
            <h2 className="text-2xl text-stone-900 mb-8" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
              Hall of Fame
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {podiumData.slice(0, 3).map((entry, index) => (
                <div
                  key={index}
                  className={`p-8 rounded-lg text-center border-2 ${
                    index === 0 ? 'bg-yellow-50 border-yellow-300' :
                    index === 1 ? 'bg-stone-50 border-stone-300' :
                    'bg-orange-50 border-orange-300'
                  }`}
                >
                  {index === 0 && <Trophy className="w-8 h-8 mx-auto mb-4 text-yellow-600" />}
                  {index === 1 && <Medal className="w-8 h-8 mx-auto mb-4 text-stone-600" />}
                  {index === 2 && <Medal className="w-8 h-8 mx-auto mb-4 text-orange-600" />}
                  <div className="text-xs uppercase tracking-wider text-stone-500 mb-2 font-medium" style={{ letterSpacing: '0.1em' }}>
                    {index === 0 ? '1st Place' : index === 1 ? '2nd Place' : '3rd Place'}
                  </div>
                  <div className="text-xl text-stone-900 mb-3 truncate" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                    {entry.player}
                  </div>
                  <div className="text-4xl text-stone-900 mb-3" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 600 }}>
                    {entry.best_score}
                  </div>
                  {entry.fastest_time && (
                    <div className="text-xs uppercase tracking-wider text-stone-500 font-medium flex items-center justify-center" style={{ letterSpacing: '0.1em' }}>
                      <Clock className="w-3 h-3 mr-1" />
                      {entry.fastest_time}s
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Scores Table */}
        <div className="border-2 border-stone-200 rounded-lg overflow-hidden">
          <div className="bg-stone-50 p-6 border-b-2 border-stone-200">
            <h2 className="text-2xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
              Recent Scores
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-100">
                <tr>
                  <th className="px-6 py-4 text-left text-xs uppercase tracking-wider text-stone-500 font-medium" style={{ letterSpacing: '0.1em' }}>Rank</th>
                  <th className="px-6 py-4 text-left text-xs uppercase tracking-wider text-stone-500 font-medium" style={{ letterSpacing: '0.1em' }}>Player</th>
                  <th className="px-6 py-4 text-right text-xs uppercase tracking-wider text-stone-500 font-medium" style={{ letterSpacing: '0.1em' }}>Score</th>
                  <th className="px-6 py-4 text-right text-xs uppercase tracking-wider text-stone-500 font-medium" style={{ letterSpacing: '0.1em' }}>Time</th>
                  <th className="px-6 py-4 text-right text-xs uppercase tracking-wider text-stone-500 font-medium" style={{ letterSpacing: '0.1em' }}>Date</th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {leaderboardData.map((entry, index) => (
                  <tr
                    key={index}
                    className={`border-b border-stone-200 ${
                      entry.player === playerName ? 'bg-green-50' : ''
                    }`}
                  >
                    <td className="px-6 py-4 text-stone-600">{index + 1}</td>
                    <td className="px-6 py-4 text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                      {entry.player}
                    </td>
                    <td className="px-6 py-4 text-stone-900 text-right font-medium">
                      {entry.score}
                    </td>
                    <td className="px-6 py-4 text-stone-600 text-right">
                      {entry.completion_time ? `${entry.completion_time}s` : '-'}
                    </td>
                    <td className="px-6 py-4 text-stone-600 text-right">
                      {entry.timestamp ? new Date(entry.timestamp).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Render onboarding
  const renderOnboarding = () => {
    if (!showOnboarding) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg p-8 max-w-lg w-full border-2 border-stone-200">
          <h2 className="text-3xl text-stone-900 mb-6" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
            How to Play
          </h2>
          <div className="space-y-6 text-stone-700 leading-relaxed">
            <p>
              You'll see two Wikipedia articles. Choose the one you think had more page views last month.
            </p>
            <div className="bg-stone-50 p-6 rounded-lg border-2 border-stone-200">
              <h3 className="text-lg text-stone-900 mb-4" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                Scoring System
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Correct answer:</span>
                  <span className="font-medium">+10 points</span>
                </div>
                <div className="flex justify-between">
                  <span>Quick answer (&lt; 3 seconds):</span>
                  <span className="font-medium">+5 bonus</span>
                </div>
                <div className="flex justify-between">
                  <span>Wrong answer:</span>
                  <span className="font-medium">-3 points</span>
                </div>
              </div>
            </div>
            <div className="bg-green-50 p-6 rounded-lg border-2 border-green-200">
              <h3 className="text-lg text-stone-900 mb-2" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                Birthday Edition
              </h3>
              <p className="text-sm text-green-800">
                Play 3 curated questions selected by Wikimedians and compete on the global leaderboard!
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowOnboarding(false)}
            className="w-full mt-8 py-4 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors text-sm uppercase tracking-wider font-medium"
            style={{ letterSpacing: '0.1em' }}
          >
            Start Playing
          </button>
        </div>
      </div>
    );
  };

  // Render language selector
  const renderLanguageSelector = () => {
    if (!showLanguageSelector) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto border-2 border-stone-200">
          <h2 className="text-3xl text-stone-900 mb-8" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
            Select Language
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setSelectedLanguage(lang.code);
                  setShowLanguageSelector(false);
                }}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  selectedLanguage === lang.code
                    ? 'border-stone-900 bg-stone-50'
                    : 'border-stone-300 hover:border-stone-500'
                }`}
              >
                <div className="text-lg text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                  {lang.nativeName}
                </div>
                <div className="text-xs uppercase tracking-wider text-stone-500 mt-1" style={{ letterSpacing: '0.1em' }}>
                  {lang.name}
                </div>
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowLanguageSelector(false)}
            className="w-full mt-8 py-4 border-2 border-stone-300 text-stone-900 rounded-lg hover:border-stone-500 transition-colors text-sm uppercase tracking-wider font-medium"
            style={{ letterSpacing: '0.1em' }}
          >
            Close
          </button>
        </div>
      </div>
    );
  };

  // Render game screen
  const renderGameScreen = () => {
    if (gameOver) {
      return renderGameOverScreen();
    }

    // Check if both articles have images or neither do
    const showImages = currentPair.length === 2 && currentPair.every(article => article.thumbnail);

    return (
      <div className="w-full max-w-6xl mx-auto">
        {/* Game Title */}
        <div className="text-center mb-8">
          <h1 className="text-4xl text-stone-900 mb-2" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 600 }}>
            Wiki Famous
          </h1>
          <p className="text-sm uppercase tracking-wider text-stone-500" style={{ letterSpacing: '0.1em' }}>
            {isCuratedMode ? 'Birthday Edition' : 'Random Mode'}
          </p>
        </div>

        {/* Score Header */}
        <div className="mb-12 pb-6 border-b-2 border-stone-200">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-10">
              <div>
                <div className="text-xs uppercase tracking-wider text-stone-500 mb-1 font-medium" style={{ letterSpacing: '0.1em' }}>Score</div>
                <p className="text-3xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{score}</p>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider text-stone-500 mb-1 font-medium" style={{ letterSpacing: '0.1em' }}>Round</div>
                <p className="text-3xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                  {isCuratedMode ? `${roundsPlayed + 1}/3` : roundsPlayed}
                </p>
              </div>
              {isCuratedMode && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-stone-500 mb-1 font-medium" style={{ letterSpacing: '0.1em' }}>Player</div>
                  <p className="text-lg text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{playerName}</p>
                </div>
              )}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-1 text-right font-medium" style={{ letterSpacing: '0.1em' }}>Accuracy</div>
              <p className="text-3xl text-stone-900 text-right" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{calculateAccuracy()}%</p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-32">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-stone-400 mb-4" />
            <p className="text-sm uppercase tracking-wider text-stone-500" style={{ letterSpacing: '0.1em' }}>Loading</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {currentPair.map((article, index) => {
              const isSelected = selectedArticle?.title === article.title;
              const isCorrect = showResult && article.views >= currentPair.find(a => a.title !== article.title)?.views;
              const isWrong = showResult && isSelected && !isCorrect;

              return (
                <button
                  key={index}
                  onClick={() => handleArticleClick(article)}
                  disabled={showResult}
                  className={`text-left p-8 rounded-lg border-2 transition-all ${
                    showResult
                      ? isCorrect
                        ? 'border-green-600 bg-green-50'
                        : isWrong
                        ? 'border-red-500 bg-red-50'
                        : 'border-stone-200 bg-white'
                      : 'border-stone-300 bg-white hover:border-stone-500 cursor-pointer hover:shadow-lg'
                  }`}
                >
                  <div className="flex items-start justify-between mb-6">
                    <h3 className="text-2xl text-stone-900 pr-4 leading-tight" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                      {article.title}
                    </h3>
                    {showResult && isCorrect && (
                      <Award className="w-6 h-6 text-green-600 flex-shrink-0" />
                    )}
                  </div>

                  {showImages && article.thumbnail && (
                    <div className="w-full mb-6 p-4 bg-stone-50 rounded-lg">
                      <img
                        src={article.thumbnail}
                        alt={article.title}
                        className="w-full h-48 object-contain rounded"
                      />
                    </div>
                  )}

                  <p className="text-sm text-stone-600 mb-6 line-clamp-3 leading-relaxed" style={{ fontFamily: 'system-ui, sans-serif' }}>
                    {article.extract}
                  </p>

                  {showResult && (
                    <div className="pt-6 border-t border-stone-200">
                      <p className="text-sm text-stone-600 mb-3">
                        <span className="text-lg font-medium text-stone-900">{formatNumber(article.views)}</span> views
                      </p>
                      <a
                        href={`https://${selectedLanguage}.wikipedia.org/wiki/${encodeURIComponent(article.title.replace(/ /g, '_'))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs uppercase tracking-wider text-stone-600 hover:text-stone-900 transition-colors font-medium"
                        style={{ letterSpacing: '0.1em' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        View Article →
                      </a>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-12 flex justify-center gap-6">
          {showResult && (
            <button
              className="px-10 py-3 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors text-sm uppercase tracking-wider font-medium"
              onClick={nextRound}
              disabled={isLoading}
              style={{ letterSpacing: '0.1em' }}
            >
              {isCuratedMode && curatedIndex >= 2 ? 'Finish' : 'Next'}
            </button>
          )}

          <button
            className="px-8 py-3 text-sm uppercase tracking-wider text-stone-600 hover:text-stone-900 transition-colors font-medium"
            onClick={() => {
              setGameStarted(false);
              setCurrentView('menu');
              setGameOver(false);
            }}
            style={{ letterSpacing: '0.1em' }}
          >
            Quit
          </button>
        </div>
      </div>
    );
  };

  // Render start screen
  const renderStartScreen = () => {
    return (
      <div className="w-full max-w-4xl mx-auto min-h-screen flex flex-col justify-center">
        <div className="text-center mb-12 md:mb-16">
          <h1 className="text-5xl md:text-7xl text-stone-900 mb-4 md:mb-8" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 600 }}>
            Wiki Famous
          </h1>
          <p className="text-lg md:text-xl text-stone-600 mb-2 md:mb-4" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 400 }}>
            Which article is more popular?
          </p>
          <p className="text-xs uppercase tracking-widest text-stone-400" style={{ letterSpacing: '0.2em' }}>
            Wikipedia's 25th Anniversary
          </p>
        </div>

        <div className="mb-8 md:mb-12">
          <div className="mb-6 md:mb-8">
            <button
              onClick={() => setShowLanguageSelector(true)}
              className="w-full flex items-center justify-between px-4 md:px-6 py-3 md:py-4 border-2 border-stone-300 rounded-lg hover:border-stone-500 transition-colors"
            >
              <div className="flex items-center">
                <Globe className="w-4 md:w-5 h-4 md:h-5 mr-2 md:mr-3 text-stone-500" />
                <span className="text-xs uppercase tracking-wider text-stone-600 font-medium" style={{ letterSpacing: '0.1em' }}>Language</span>
              </div>
              <span className="text-base md:text-lg text-stone-900" style={{ fontFamily: 'Playfair Display, serif' }}>
                {languages.find(l => l.code === selectedLanguage)?.nativeName}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 md:gap-4 mb-4 md:mb-6">
            <button
              className="py-4 md:py-6 border-2 border-stone-300 rounded-lg hover:border-stone-500 transition-colors text-xs md:text-sm uppercase tracking-wider text-stone-900 font-medium"
              onClick={() => startGame('random')}
              style={{ letterSpacing: '0.1em' }}
            >
              Random Mode
            </button>
            <button
              className={`py-4 md:py-6 rounded-lg transition-colors text-xs md:text-sm uppercase tracking-wider font-medium relative ${
                birthdayModePlayed
                  ? 'bg-green-600 text-white cursor-not-allowed'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
              onClick={() => startGame('curated')}
              disabled={birthdayModePlayed}
              style={{ letterSpacing: '0.1em' }}
            >
              {birthdayModePlayed ? (
                <span className="flex items-center justify-center">
                  <Medal className="w-3 md:w-4 h-3 md:h-4 mr-2" />
                  Completed
                </span>
              ) : (
                'Birthday Edition'
              )}
            </button>
          </div>

          <div className="text-center">
            <p className="text-xs uppercase tracking-widest text-stone-400" style={{ letterSpacing: '0.15em' }}>
              Three Curated Questions • Global Leaderboard
            </p>
          </div>

          {curatedModeError && (
            <div className="mt-4 p-4 border-2 border-red-200 bg-red-50 rounded-lg">
              <p className="text-red-700 text-sm">
                Birthday Edition Error: {curatedModeError}
              </p>
              <p className="text-red-600 text-xs mt-2">
                Try Random Mode or check the Google Sheets connection.
              </p>
            </div>
          )}
        </div>

        <div className="text-center mb-8 md:mb-12">
          <button
            className="inline-flex items-center px-6 md:px-8 py-3 md:py-4 border-2 border-stone-300 rounded-lg hover:border-stone-500 transition-colors text-xs md:text-sm uppercase tracking-wider text-stone-900 font-medium"
            onClick={goToLeaderboard}
            style={{ letterSpacing: '0.1em' }}
          >
            <Trophy className="w-3 md:w-4 h-3 md:h-4 mr-2" />
            Leaderboard
          </button>
        </div>

        <div className="text-center">
          <button
            className="text-xs uppercase tracking-widest text-stone-400 hover:text-stone-600 transition-colors"
            onClick={() => setShowOnboarding(true)}
            style={{ letterSpacing: '0.15em' }}
          >
            How to Play
          </button>
        </div>
      </div>
    );
  };

  // Render game over screen
  const renderGameOverScreen = () => {
    return (
      <div className="w-full max-w-2xl mx-auto min-h-screen flex flex-col justify-center">
        <div className="text-center mb-8 md:mb-12">
          <h1 className="text-4xl md:text-5xl text-stone-900 mb-4 md:mb-6" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 600 }}>
            Complete
          </h1>
          <p className="text-xs uppercase tracking-widest text-stone-400" style={{ letterSpacing: '0.2em' }}>
            Game Finished
          </p>
        </div>

        <div className="mb-8 md:mb-12">
          <div className="grid grid-cols-2 gap-3 md:gap-4 mb-6 md:mb-8">
            <div className="p-6 md:p-8 bg-stone-50 border-2 border-stone-200 rounded-lg text-center">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-2 md:mb-3 font-medium" style={{ letterSpacing: '0.1em' }}>Final Score</div>
              <p className="text-3xl md:text-5xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{score}</p>
            </div>
            <div className="p-6 md:p-8 bg-stone-50 border-2 border-stone-200 rounded-lg text-center">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-2 md:mb-3 font-medium" style={{ letterSpacing: '0.1em' }}>Accuracy</div>
              <p className="text-3xl md:text-5xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{calculateAccuracy()}%</p>
            </div>
          </div>

          {isCuratedMode && gameStartTimestamp && (
            <div className="text-center p-6 md:p-8 bg-stone-50 border-2 border-stone-200 rounded-lg mb-6 md:mb-8">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-2 md:mb-3 font-medium" style={{ letterSpacing: '0.1em' }}>Completion Time</div>
              <p className="text-3xl md:text-4xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>
                {((Date.now() - gameStartTimestamp) / 1000).toFixed(2)}s
              </p>
            </div>
          )}

          <div className="text-center p-4 md:p-6 border-t-2 border-stone-200">
            <div className="text-xs uppercase tracking-wider text-stone-500 mb-2 font-medium" style={{ letterSpacing: '0.1em' }}>Questions</div>
            <p className="text-xl md:text-2xl text-stone-900" style={{ fontFamily: 'Playfair Display, serif', fontWeight: 500 }}>{roundsPlayed}</p>
          </div>

          {isCuratedMode && scoreSubmitted && (
            <div className="mt-6 md:mt-8 p-4 md:p-6 border-2 border-green-600 bg-green-50 rounded-lg text-center">
              <p className="text-xs md:text-sm uppercase tracking-wider text-green-800 font-medium" style={{ letterSpacing: '0.1em' }}>
                Score Submitted to Leaderboard
              </p>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {isCuratedMode && (
            <button
              className="w-full py-3 md:py-4 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors flex items-center justify-center text-xs md:text-sm uppercase tracking-wider font-medium"
              onClick={goToLeaderboard}
              style={{ letterSpacing: '0.1em' }}
            >
              <Trophy className="w-3 md:w-4 h-3 md:h-4 mr-2" />
              View Leaderboard
            </button>
          )}

          <button
            className="w-full py-3 md:py-4 border-2 border-stone-300 rounded-lg hover:border-stone-500 transition-colors text-xs md:text-sm uppercase tracking-wider text-stone-900 font-medium"
            onClick={() => {
              if (isCuratedMode) {
                // Birthday mode can only be played once, return to menu
                setGameStarted(false);
                setCurrentView('menu');
                setGameOver(false);
              } else {
                startGame('random');
              }
            }}
            style={{ letterSpacing: '0.1em' }}
          >
            {isCuratedMode ? 'Back to Menu' : 'Play Again'}
          </button>
        </div>
      </div>
    );
  };

  // Main render based on current view
  return (
    <div className="min-h-screen bg-white px-4 py-8 md:py-12 overflow-hidden">
      {/* Add Playfair Display font and custom styles */}
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <style jsx>{`
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .line-clamp-3 {
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>

      {showOnboarding && renderOnboarding()}
      {showLanguageSelector && renderLanguageSelector()}
      {showUsernamePrompt && renderUsernamePrompt()}

      {currentView === 'menu' && renderStartScreen()}
      {currentView === 'game' && renderGameScreen()}
      {currentView === 'leaderboard' && renderLeaderboardPage()}

      <div style={{ textAlign: 'center', marginTop: '2rem', padding: '1rem', fontSize: '0.9rem', color: '#666' }}>
        Made with open Wikimedia data (Wikipedia CC BY-SA 4.0, Wikidata CC0).
      </div>
    </div>
  );
};

export default WikiFamous;