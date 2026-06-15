import { useState, useRef, useEffect } from 'react';
import './styles.css';

// --- Configuration & Helpers ---
const members = [
    { id: 'me', name: 'You', initials: 'Y', color: 'green' },
    { id: 'alice', name: 'Alice', initials: 'A', color: 'blue' },
    { id: 'charlie', name: 'Charlie', initials: 'C', color: 'orange' },
    { id: 'diana', name: 'Diana', initials: 'D', color: 'purple' }
];

const initialSpots = [
    { id: 1, text: "ArtScience Museum 🏛️", type: "activity", budget: "$$", member: members[0], time: "just now" },
    { id: 2, text: "Maxwell Food Centre — need hainanese chicken rice 🍗", type: "food", budget: "$", member: members[1], time: "2 min ago" },
    { id: 3, text: "https://maps.google.com/tpagar-bars", type: "bar", budget: "$$$", member: members[2], time: "5 min ago" },
    { id: 4, text: "I really want somewhere with a view... maybe near Marina Bay? 💭", type: null, budget: null, member: members[3], time: "8 min ago" }
];

const friendResponses = [
    { member: 1, texts: ['Ooh good choice! 👍', 'I agree, let\'s add that!', 'Sounds fun!', 'Count me in!'] },
    { member: 2, texts: ['Can also try the place next to it', 'How about we add a backup option?', 'Nice! Any food recommendations?', 'I know a great spot nearby'] },
    { member: 3, texts: ['Yes please! 🙌', 'I\'m down for that', 'Perfect for my Instagram 😂', 'As long as there\'s good food after'] }
];

function detectType(text) {
    const lower = text.toLowerCase();
    if (lower.match(/https?:\/\//)) return 'link';
    if (lower.match(/restaurant|food|eat|lunch|dinner|snack|coffee|cuisine/)) return 'food';
    if (lower.match(/museum|gallery|park|attraction|visit|tour/)) return 'activity';
    if (lower.match(/bar|pub|drink|cocktail|nightlife/)) return 'bar';
    return null;
}

function detectBudget(text) {
    const lower = text.toLowerCase();
    if (lower.match(/cheap|street food|hawker|low budget|\$/)) return '$';
    if (lower.match(/mid|moderate|reasonable|\$\$/)) return '$$';
    if (lower.match(/expensive|high-end|premium|fine dining|\$\$\$/)) return '$$$';
    return null;
}

// --- Main App Component ---
export default function App() {
    const [currentView, setCurrentView] = useState('workspace');
    const [spots, setSpots] = useState(initialSpots);
    const [inputText, setInputText] = useState('');
    const [selectedTag, setSelectedTag] = useState(null);
    const [isLockModalOpen, setIsLockModalOpen] = useState(false);
    const [itineraryLoading, setItineraryLoading] = useState(false);
    const [finalItinerary, setFinalItinerary] = useState(null);
    const feedEndRef = useRef(null);

    // Auto-scroll feed
    useEffect(() => {
        feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [spots]);

    const handleAddSpot = (text, memberIndex = 0) => {
        if (!text.trim()) return;
        const newSpot = {
            id: Date.now(),
            text: text,
            type: detectType(text) || selectedTag,
            budget: detectBudget(text),
            member: members[memberIndex],
            time: 'just now'
        };
        setSpots(prev => [...prev, newSpot]);
        setInputText('');
        setSelectedTag(null);

        // Simulate friend response
        if (memberIndex === 0) {
            setTimeout(() => {
                const response = friendResponses[Math.floor(Math.random() * friendResponses.length)];
                const friendText = response.texts[Math.floor(Math.random() * response.texts.length)];
                handleAddSpot(friendText, response.member);
            }, 2000 + Math.random() * 3000);
        }
    };

    const handleClearAll = () => {
        if (window.confirm('Clear all spots from the workspace?')) {
            setSpots([]);
        }
    };

    const handleLockIn = async () => {
        setIsLockModalOpen(false);
        setCurrentView('itinerary');
        setItineraryLoading(true);

        const spotList = spots.map(s => `${s.member.name} suggested: ${s.text}`).join('; ');

        try {
            const res = await fetch("https://apihub.agnes-ai.com/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${import.meta.env.VITE_AGNES_API_KEY}`
                },
                body: JSON.stringify({
                    model: "agnes-2.0-flash",
                    messages: [
                        {
                            role: "system",
                            content: "You are a travel mediator for a group outing in Singapore. Read the suggested locations. Group them logically by proximity. Output a concise, 1-day itinerary outline with time blocks. Format it clearly using plain text or basic emojis."
                        },
                        {
                            role: "user",
                            content: `Group suggestions: ${spotList}`
                        }
                    ]
                })
            });

            const data = await res.json();
            if (data.choices && data.choices.length > 0) {
                setFinalItinerary(data.choices[0].message.content);
            } else {
                setFinalItinerary("Error generating itinerary.");
            }
        } catch (error) {
            console.error(error);
            setFinalItinerary("Network error connecting to Agnes API.");
        } finally {
            setItineraryLoading(false);
        }
    };

    // Generate AI Insights dynamically
    const generateInsights = () => {
        const allText = spots.map(s => s.text).join(' ');
        let insights = [];
        
        const budgets = spots.filter(s => s.budget).map(s => s.budget);
        if (new Set(budgets).size > 1) {
            insights.push({ dot: 'budget', text: <span><strong>Budget spread detected:</strong> Multiple budget ranges found. Looking for compromise spots that work for everyone.</span> });
        }
        
        if (allText.toLowerCase().match(/view|scenery|aesthetic|vibe|romantic/)) {
            insights.push({ dot: 'vibe', text: <span><strong>Vibe theme forming:</strong> Members are mentioning atmosphere and views. Prioritizing spots with good scenery.</span> });
        }
        
        const locationMatches = ['marina bay', 'bayfront', 'cbd', 'tanjong pagar', 'maxwell'].filter(keyword => allText.toLowerCase().includes(keyword));
        if (locationMatches.length >= 2) {
            insights.push({ dot: 'location', text: <span><strong>Location cluster forming:</strong> {locationMatches.slice(0, 3).join(', ')} area is popular. Suggesting spots in this cluster.</span> });
        }
        
        if (insights.length === 0 && spots.length > 0) {
            insights.push({ dot: 'location', text: <span><strong>Planning in progress:</strong> {spots.length} spots suggested. The group is getting close to a decision!</span> });
        }
        return insights;
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', width: '100vw' }}>
            
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="logo">
                        <div className="logo-icon">✨</div>
                        <div>
                            <h1>Agnes</h1>
                            <span className="tagline">Outing Planning, Solved</span>
                        </div>
                    </div>
                </div>
                <nav className="sidebar-nav">
                    <div className="nav-section">
                        <span className="nav-label">Workspace</span>
                        <ul>
                            <li className={`nav-item ${currentView === 'workspace' ? 'active' : ''}`} onClick={() => setCurrentView('workspace')}>
                                <span className="nav-icon">📝</span>
                                <span>Shared Workspace</span>
                            </li>
                            <li className={`nav-item ${currentView === 'agents' ? 'active' : ''}`} onClick={() => setCurrentView('agents')}>
                                <span className="nav-icon">🤖</span>
                                <span>AgnesClaw Agents</span>
                            </li>
                            <li className={`nav-item ${currentView === 'itinerary' ? 'active' : ''}`} onClick={() => setCurrentView('itinerary')}>
                                <span className="nav-icon">📋</span>
                                <span>Itinerary</span>
                            </li>
                        </ul>
                    </div>
                    <div className="nav-section">
                        <span className="nav-label">Group</span>
                        <ul>
                            <li className="group-member">
                                <div className="avatar green">Y</div>
                                <span>You (Brendon)</span>
                                <span className="status online">●</span>
                            </li>
                            <li className="group-member">
                                <div className="avatar blue">A</div>
                                <span>Alice</span>
                                <span className="status online">●</span>
                            </li>
                            <li className="group-member">
                                <div className="avatar orange">C</div>
                                <span>Charlie</span>
                                <span className="status online">●</span>
                            </li>
                            <li className="group-member">
                                <div className="avatar purple">D</div>
                                <span>Diana</span>
                                <span className="status away">●</span>
                            </li>
                        </ul>
                    </div>
                    <div className="sidebar-footer">
                        <button className="lock-btn" onClick={() => setIsLockModalOpen(true)}>
                            <span>🔒</span>
                            <span>Lock It In — @Agnes</span>
                        </button>
                    </div>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                
                {/* Workspace View */}
                <div className={`view ${currentView === 'workspace' ? 'active' : ''}`} id="workspace-view">
                    <div className="workspace-header">
                        <div>
                            <h2>Shared Workspace</h2>
                            <p className="subtitle">Everyone drops their ideas here. Agnes reads everything and keeps track.</p>
                        </div>
                        <div className="workspace-actions">
                            <button className="action-btn" onClick={handleClearAll}>Clear All</button>
                        </div>
                    </div>

                    <div className="workspace-layout">
                        <div className="workspace-input-area">
                            <div className="input-box">
                                <div className="input-header">
                                    <span className="input-label">Add a spot, link, or idea...</span>
                                    <span className="input-hint">Supports URLs, text, or just type a place name</span>
                                </div>
                                <textarea 
                                    id="spotInput" 
                                    placeholder='Try: "ArtScience Museum" or paste a Google Maps link...' 
                                    rows="3"
                                    value={inputText}
                                    onChange={e => setInputText(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddSpot(inputText); } }}
                                />
                                <div className="input-footer">
                                    <div className="input-tags">
                                        <button className="tag-btn" style={{ background: selectedTag === 'link' ? 'var(--color-primary)' : '', color: selectedTag === 'link' ? 'white' : '' }} onClick={() => setSelectedTag('link')}>🔗 Link</button>
                                        <button className="tag-btn" style={{ background: selectedTag === 'food' ? 'var(--color-primary)' : '', color: selectedTag === 'food' ? 'white' : '' }} onClick={() => setSelectedTag('food')}>🍜 Food</button>
                                        <button className="tag-btn" style={{ background: selectedTag === 'activity' ? 'var(--color-primary)' : '', color: selectedTag === 'activity' ? 'white' : '' }} onClick={() => setSelectedTag('activity')}>🎯 Activity</button>
                                        <button className="tag-btn" style={{ background: selectedTag === 'bar' ? 'var(--color-primary)' : '', color: selectedTag === 'bar' ? 'white' : '' }} onClick={() => setSelectedTag('bar')}>🍸 Bar</button>
                                    </div>
                                    <button className="add-btn" onClick={() => handleAddSpot(inputText)}>Add Spot ✨</button>
                                </div>
                            </div>

                            <div className="recent-mentions">
                                <h4>Recent Mentions in Chat</h4>
                                <div className="mention-chips">
                                    {['ArtScience Museum', 'Maxwell Food Centre', 'Tanjong Pagar bar', 'Satay by the Bay', 'Gardens by the Bay', 'Jewel Changi'].map(spot => (
                                        <span key={spot} className="mention-chip" onClick={() => setInputText(spot)}>{spot}</span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="workspace-feed">
                            <div className="feed-header">
                                <h3>Live Feed</h3>
                                <span className="feed-count">{spots.length} spots added</span>
                            </div>
                            <div className="feed-list">
                                {spots.map(spot => (
                                    <div key={spot.id} className="feed-entry">
                                        <div className={`feed-avatar ${spot.member.color}`}>{spot.member.initials}</div>
                                        <div className="feed-content">
                                            <div className="feed-meta">
                                                <span className="feed-author">{spot.member.name}</span>
                                                <span className="feed-time">{spot.time}</span>
                                            </div>
                                            <div className="feed-text">{spot.text}</div>
                                            {(spot.type || spot.budget) && (
                                                <div className="feed-tags">
                                                    {spot.type && <span className={`feed-tag ${spot.type}`}>{spot.type}</span>}
                                                    {spot.budget && <span className="feed-tag budget">{spot.budget}</span>}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                <div ref={feedEndRef} />
                            </div>
                        </div>
                    </div>

                    <div className="ai-insights">
                        <div className="insights-header">
                            <div className="insights-title">
                                <span className="insights-icon">✨</span>
                                <h3>Agnes is watching...</h3>
                            </div>
                            <span className="insights-badge">AI Active</span>
                        </div>
                        <div className="insights-body">
                            {generateInsights().map((insight, idx) => (
                                <div key={idx} className="insight-item">
                                    <span className={`insight-dot ${insight.dot}`}></span>
                                    <p>{insight.text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Agents View */}
                <div className={`view ${currentView === 'agents' ? 'active' : ''}`} id="agents-view">
                    <div className="agents-header">
                        <h2>AgnesClaw Agents</h2>
                        <p>Specialized AI agents working in the background to optimize your outing.</p>
                    </div>

                    <div className="agents-grid">
                        <div className="agent-card routing-agent">
                            <div className="agent-header">
                                <div className="agent-icon">🗺️</div>
                                <div>
                                    <h3>Routing Agent</h3>
                                    <span className="agent-status active">Active — Optimizing routes</span>
                                </div>
                            </div>
                            <div className="agent-body">
                                <div className="route-map">
                                    <svg viewBox="0 0 400 250" className="route-svg">
                                        <line x1="30" y1="200" x2="370" y2="50" stroke="#E74C3C" strokeWidth="3" strokeDasharray="8,4"/>
                                        <circle cx="60" cy="180" r="12" fill="#2D6A4F" className="route-point" />
                                        <text x="60" y="205" textAnchor="middle" fontSize="9" fill="#666">Museum</text>
                                        
                                        <circle cx="140" cy="140" r="12" fill="#E76F51" className="route-point" />
                                        <text x="140" y="165" textAnchor="middle" fontSize="9" fill="#666">Maxwell</text>
                                        
                                        <circle cx="230" cy="95" r="12" fill="#457B9D" className="route-point" />
                                        <text x="230" y="120" textAnchor="middle" fontSize="9" fill="#666">Satay Bay</text>
                                        
                                        <circle cx="340" cy="55" r="12" fill="#F4A261" className="route-point" />
                                        <text x="340" y="80" textAnchor="middle" fontSize="9" fill="#666">TPagar</text>
                                        
                                        <path d="M72 170 Q100 155 128 148" stroke="#333" strokeWidth="2" fill="none" markerEnd="url(#arrowhead)"/>
                                        <path d="M152 132 Q190 115 218 103" stroke="#333" strokeWidth="2" fill="none" markerEnd="url(#arrowhead)"/>
                                        <path d="M242 87 Q290 72 328 63" stroke="#333" strokeWidth="2" fill="none" markerEnd="url(#arrowhead)"/>
                                        
                                        <defs>
                                            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
                                                <polygon points="0 0, 10 3.5, 0 7" fill="#333"/>
                                            </marker>
                                        </defs>
                                    </svg>
                                </div>
                                <div className="route-info">
                                    <h4>Optimized Route Order</h4>
                                    <ol className="route-steps">
                                        <li><span className="step-time">10:00 AM</span><span className="step-name">ArtScience Museum</span><span className="step-detail">2hr visit</span></li>
                                        <li><span className="step-time">12:15 PM</span><span className="step-name">Maxwell Food Centre</span><span className="step-detail">🚇 8 min from MRT</span></li>
                                        <li><span className="step-time">1:00 PM</span><span className="step-name">Satay by the Bay</span><span className="step-detail">🚶 10 min walk</span></li>
                                        <li><span className="step-time">3:00 PM</span><span className="step-name">Tanjong Pagar Bars</span><span className="step-detail">🚇 15 min total</span></li>
                                    </ol>
                                </div>
                            </div>
                        </div>

                        <div className="agent-card mediator-agent">
                            <div className="agent-header">
                                <div className="agent-icon">⚖️</div>
                                <div>
                                    <h3>Mediator Agent</h3>
                                    <span className="agent-status active">Active — Finding compromises</span>
                                </div>
                            </div>
                            <div className="agent-body">
                                <div className="conflict-display">
                                    <div className="conflict-sides">
                                        <div className="conflict-person">
                                            <div className="person-avatar blue">A</div>
                                            <h4>Alice wants</h4>
                                            <p className="person-preference">Cheap street food 🍜</p>
                                            <span className="budget-tag">$ Budget-friendly</span>
                                        </div>
                                        <div className="conflict-vs">VS</div>
                                        <div className="conflict-person">
                                            <div className="person-avatar orange">C</div>
                                            <h4>Charlie wants</h4>
                                            <p className="person-preference">High-end dinner 🍷</p>
                                            <span className="budget-tag premium">Premium experience</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="mediator-suggestion">
                                    <div className="suggestion-header">
                                        <span className="suggestion-icon">💡</span>
                                        <h4>Agnes Suggests</h4>
                                    </div>
                                    <div className="suggestion-content">
                                        <p><strong>Satay by the Bay</strong> 🌟</p>
                                        <p>It has the local food vibe Alice wants, but the waterfront view gives Charlie the premium experience.</p>
                                    </div>
                                </div>
                                <div className="vote-tracker">
                                    <h4>Group Consensus</h4>
                                    <div className="vote-bar"><div className="vote-segment vote-yes" style={{ width: '75%' }}>4/4 agree</div></div>
                                    <div className="vote-details">
                                        <span className="voter green">✓ You</span>
                                        <span className="voter blue">✓ Alice</span>
                                        <span className="voter orange">✓ Charlie</span>
                                        <span className="voter purple">✓ Diana</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Itinerary View */}
                <div className={`view ${currentView === 'itinerary' ? 'active' : ''}`} id="itinerary-view">
                    <div className="itinerary-header">
                        <div>
                            <h2>Your Itinerary</h2>
                            <p className="subtitle">Generated by Agnes — Time-blocked, optimized, ready to share.</p>
                        </div>
                        <div className="itinerary-actions">
                            <button className="btn-export" onClick={() => alert('PDF export demo')}>📄 Export PDF</button>
                            <button className="btn-share" onClick={() => alert('Link copied!')}>📤 Share</button>
                        </div>
                    </div>

                    <div className="itinerary-container">
                        {itineraryLoading ? (
                            <div style={{ padding: '40px', textAlign: 'center', background: 'var(--color-bg-card)', borderRadius: '12px', border: '1px solid var(--color-primary)' }}>
                                <h3 style={{ color: 'var(--color-primary-light)' }}>✨ Agnes is thinking...</h3>
                                <p style={{ color: 'var(--color-text-muted)', marginTop: '10px' }}>Calculating routes, balancing budgets, and mediating conflicts.</p>
                            </div>
                        ) : finalItinerary ? (
                            <div style={{ background: 'var(--color-bg-card)', padding: '30px', borderRadius: '12px', whiteSpace: 'pre-wrap', lineHeight: '1.6', fontSize: '15px' }}>
                                {finalItinerary}
                            </div>
                        ) : (
                            // Render your original beautiful hardcoded timeline BEFORE they click generate
                            <>
                                <div className="itinerary-title-card">
                                    <div className="title-card-top">
                                        <h1>Weekend Outing — Marina Bay & CBD 🌆</h1>
                                        <span className="itinerary-date">Saturday, 21 June 2026</span>
                                    </div>
                                    <div className="title-card-meta">
                                        <div className="meta-item"><span className="meta-icon">👥</span><span>4 people</span></div>
                                        <div className="meta-item"><span className="meta-icon">💰</span><span>Mid-range (~$50-70/person)</span></div>
                                        <div className="meta-item"><span className="meta-icon">🚇</span><span>MRT + Walking</span></div>
                                    </div>
                                </div>
                                <div className="itinerary-timeline">
                                    <div className="timeline-block">
                                        <div className="block-time">10:00 AM</div>
                                        <div className="block-content">
                                            <h3>🏛️ ArtScience Museum</h3>
                                            <p className="block-location">📍 Bayfront Avenue</p>
                                            <div className="block-details">
                                                <div className="detail-chip">⏱️ Estimated: 2 hours</div>
                                            </div>
                                            <div className="block-visual">
                                                <div className="visual-placeholder museum"><span>🏛️</span><span>ArtScience Museum</span></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>

            </main>

            {/* Lock Modal */}
            <div className={`modal-overlay ${isLockModalOpen ? 'active' : ''}`} onClick={(e) => { if(e.target.className.includes('modal-overlay')) setIsLockModalOpen(false) }}>
                <div className="modal">
                    <div className="modal-header">
                        <h2>🔒 Lock In Itinerary?</h2>
                        <p>This will generate a final, time-blocked itinerary for the group.</p>
                    </div>
                    <div className="modal-preview">
                        <h4>Preview</h4>
                        <div className="preview-items">
                            {spots.slice(0,4).map((s, i) => (
                                <div key={i} className="preview-item">📍 {s.text}</div>
                            ))}
                        </div>
                    </div>
                    <div className="modal-actions">
                        <button className="btn-cancel" onClick={() => setIsLockModalOpen(false)}>Cancel</button>
                        <button className="btn-confirm" onClick={handleLockIn}>🔒 Yes, Lock It In!</button>
                    </div>
                </div>
            </div>

        </div>
    );
}