# P2P Social Network Examples

This repository contains multiple implementations of peer-to-peer social networking applications using OrbitDB and Libp2p.

## 🌟 Available Applications

### 1. **P2P Social Network** (Recommended)
A Twitter/Facebook-like social media platform with posts, likes, and replies.

**Features:**
- ✅ Create and share posts
- ✅ Like/unlike posts
- ✅ Reply to posts
- ✅ Share posts (copy link)
- ✅ Real-time updates via P2P
- ✅ Persistent storage in OrbitDB
- ✅ No central server required

**Run:** `npm run start-social`
**Access:** `http://localhost:8080/social-index.html`

### 2. **Libp2p P2P Chat**
A true P2P chat using Libp2p's full capabilities with DHT and mDNS.

**Features:**
- ✅ Direct peer-to-peer communication
- ✅ Automatic peer discovery
- ✅ Distributed hash table (DHT)
- ✅ mDNS local discovery
- ✅ Gossipsub messaging
- ✅ Persistent message history

**Run:** `npm run start-libp2p`
**Access:** `http://localhost:8080/libp2p-index.html`

### 3. **Signaling Server Chat**
A chat application with a centralized signaling server for cross-browser communication.

**Features:**
- ✅ Cross-browser communication
- ✅ Centralized signaling server
- ✅ File-based message persistence
- ✅ Real-time updates
- ✅ Twitter-like UI

**Run:** `npm run start-all`
**Access:** `http://localhost:8080/index.html`

## 🚀 Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Choose your application:**
   ```bash
   # P2P Social Network (Recommended)
   npm run start-social
   
   # Libp2p P2P Chat
   npm run start-libp2p
   
   # Signaling Server Chat
   npm run start-all
   ```

3. **Open your browser:**
   - Social Network: `http://localhost:8080/social-index.html`
   - Libp2p Chat: `http://localhost:8080/libp2p-index.html`
   - Signaling Chat: `http://localhost:8080/index.html`

4. **Test with multiple browsers:**
   - Open the same URL in different browsers
   - Create posts/messages
   - See real-time updates across all instances

## 🔧 Technical Details

### P2P Social Network Architecture

- **Posts Database**: Stores all user posts
- **Likes Database**: Stores all likes/reactions
- **Replies Database**: Stores all replies to posts
- **OrbitDB**: Provides distributed, persistent storage
- **Libp2p**: Handles peer-to-peer communication
- **Gossipsub**: Efficient pubsub messaging

### Key Technologies

- **OrbitDB**: Serverless, distributed database
- **Libp2p**: Modular peer-to-peer networking stack
- **IPFS/Helia**: InterPlanetary File System
- **WebSockets**: Browser communication protocol
- **WebRTC**: Direct browser-to-browser connections
- **IndexedDB**: Browser-side persistent storage

## 🌐 P2P Features

### True Decentralization
- No central server required
- Peer-to-peer communication
- Distributed data storage
- Automatic peer discovery

### Persistence
- Messages/posts stored in OrbitDB
- Cross-peer replication
- Browser-side IndexedDB backup
- Survives peer disconnections

### Real-time Updates
- Instant message delivery
- Live peer connection status
- Real-time like/reply counts
- Cross-browser synchronization

## 🎯 Use Cases

- **Social Media**: Decentralized Twitter/Facebook alternative
- **Team Communication**: P2P team chat without servers
- **Community Forums**: Decentralized discussion platforms
- **Content Sharing**: P2P content distribution
- **Collaborative Tools**: Real-time collaborative applications

## 🔍 Testing

1. **Single Browser**: Test basic functionality
2. **Multiple Tabs**: Test same-origin communication
3. **Multiple Browsers**: Test cross-browser P2P
4. **Network Isolation**: Test offline/online scenarios
5. **Peer Discovery**: Test automatic peer finding

## 📱 Browser Compatibility

- ✅ Chrome/Chromium
- ✅ Firefox
- ✅ Safari (with polyfills)
- ✅ Edge
- ✅ Mobile browsers

## 🛠️ Development

### File Structure
```
├── social-network.js          # P2P Social Network implementation
├── social-index.html          # Social Network UI
├── libp2p-chat.js            # Libp2p P2P Chat implementation
├── libp2p-index.html         # Libp2p Chat UI
├── chat.js                   # Signaling Server Chat implementation
├── index.html                # Signaling Chat UI
├── signaling-server.js       # WebSocket signaling server
└── webpack-*.config.js       # Build configurations
```

### Building
```bash
# Build all versions
npm run build
npm run build-libp2p
npm run build-social

# Development with auto-reload
npm run dev
```

## 🌟 Why P2P?

- **Privacy**: No central server collecting data
- **Resilience**: Works even if servers go down
- **Scalability**: No server bottlenecks
- **Cost**: No server hosting costs
- **Freedom**: No platform lock-in
- **Censorship Resistance**: No single point of control

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

---

**Built with ❤️ using OrbitDB, Libp2p, and modern web technologies.**