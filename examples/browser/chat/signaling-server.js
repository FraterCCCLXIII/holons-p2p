const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

const clients = new Map();
const MESSAGE_HISTORY_FILE = path.join(__dirname, 'message-history.json');
let messageHistory = [];

// Load message history from file on startup
function loadMessageHistory() {
    try {
        if (fs.existsSync(MESSAGE_HISTORY_FILE)) {
            const data = fs.readFileSync(MESSAGE_HISTORY_FILE, 'utf8');
            messageHistory = JSON.parse(data);
            console.log(`📚 Loaded ${messageHistory.length} messages from history file`);
        } else {
            console.log('📚 No message history file found, starting fresh');
        }
    } catch (error) {
        console.error('❌ Error loading message history:', error);
        messageHistory = [];
    }
}

// Save message history to file
function saveMessageHistory() {
    try {
        fs.writeFileSync(MESSAGE_HISTORY_FILE, JSON.stringify(messageHistory, null, 2));
        console.log(`💾 Saved ${messageHistory.length} messages to history file`);
    } catch (error) {
        console.error('❌ Error saving message history:', error);
    }
}

console.log('🚀 Starting OrbitDB Chat Signaling Server...');

// Load message history on startup
loadMessageHistory();

wss.on('connection', (ws, req) => {
    const clientId = Math.random().toString(36).substr(2, 9);
    console.log(`📱 New client connected: ${clientId}`);
    
    // Store client info
    clients.set(ws, {
        id: clientId,
        peerId: null,
        connectedAt: Date.now()
    });
    
    // Send welcome message
    ws.send(JSON.stringify({
        type: 'welcome',
        clientId: clientId,
        messageHistory: messageHistory
    }));
    
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            const client = clients.get(ws);
            
            switch (message.type) {
                case 'register':
                    client.peerId = message.peerId;
                    console.log(`👤 Client ${clientId} registered with peer ID: ${message.peerId}`);
                    
                    // Notify other clients about new peer
                    broadcastToOthers(ws, {
                        type: 'peer-joined',
                        peerId: message.peerId,
                        clientId: clientId
                    });
                    break;
                    
                case 'message-sync':
                    console.log(`💬 Message from ${clientId}: ${message.message.content}`);
                    
                    // Add to message history
                    const messageWithId = {
                        ...message.message,
                        clientId: clientId,
                        serverTimestamp: Date.now()
                    };
                    messageHistory.push(messageWithId);
                    
                    // Keep only last 1000 messages (increased for persistence)
                    if (messageHistory.length > 1000) {
                        messageHistory = messageHistory.slice(-1000);
                    }
                    
                    // Save to file immediately
                    saveMessageHistory();
                    
                    // Broadcast to all other clients
                    broadcastToOthers(ws, {
                        type: 'message-sync',
                        message: messageWithId
                    });
                    break;
                    
                case 'ping':
                    ws.send(JSON.stringify({ type: 'pong' }));
                    break;
                    
                default:
                    console.log(`❓ Unknown message type: ${message.type}`);
            }
        } catch (error) {
            console.error('❌ Error processing message:', error);
        }
    });
    
    ws.on('close', () => {
        const client = clients.get(ws);
        if (client) {
            console.log(`👋 Client ${client.id} disconnected`);
            
            // Notify other clients about peer leaving
            if (client.peerId) {
                broadcastToOthers(ws, {
                    type: 'peer-left',
                    peerId: client.peerId,
                    clientId: client.id
                });
            }
            
            clients.delete(ws);
        }
    });
    
    ws.on('error', (error) => {
        console.error(`❌ WebSocket error for client ${clientId}:`, error);
    });
});

function broadcastToOthers(senderWs, message) {
    clients.forEach((client, ws) => {
        if (ws !== senderWs && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
        }
    });
}

// Start server
const PORT = 8081;
server.listen(PORT, () => {
    console.log(`🌐 Signaling server running on ws://localhost:${PORT}`);
    console.log(`📊 Ready to handle cross-browser communication`);
    console.log(`💡 Connect browsers to: http://localhost:8080`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down signaling server...');
    console.log('💾 Saving final message history...');
    saveMessageHistory();
    wss.close(() => {
        server.close(() => {
            console.log('✅ Server closed');
            process.exit(0);
        });
    });
});