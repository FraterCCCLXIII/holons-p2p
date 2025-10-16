# Holons P2P Chat Examples

A collection of peer-to-peer chat applications built with OrbitDB, featuring multiple networking approaches and enhanced browser compatibility.

## 🌟 Features

- **Multiple P2P Implementations**: Original OrbitDB, LibP2P, and Social Network chat
- **Browser-Compatible**: WebRTC and WebSocket transports with proper polyfills
- **Real-time Synchronization**: Posts and messages sync across multiple tabs/users
- **Circuit Relay Support**: NAT traversal for better connectivity
- **Pubsub Peer Discovery**: Automatic peer discovery and connection
- **Modern UI**: Clean, responsive interface with dark theme
- **No Central Servers**: True peer-to-peer networking (LibP2P version)

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher)
- Modern web browser with WebRTC support

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/FraterCCCLXIII/holons-p2p.git
   cd holons-p2p
   ```

2. **Install dependencies**
   ```bash
   cd examples/browser/chat
   npm install
   ```

3. **Build and start**
   ```bash
   # For Social Network Chat (recommended)
   npm run build-social && python3 -m http.server 8080
   
   # For LibP2P Chat
   npm run build-libp2p && python3 -m http.server 8080
   
   # For Original OrbitDB Chat (requires signaling server)
   npm run build && python3 -m http.server 8080
   ```

4. **Open in browser**
   - Social Network: `http://localhost:8080/social-index.html`
   - LibP2P Chat: `http://localhost:8080/libp2p-index.html`
   - Original Chat: `http://localhost:8080/index.html`

## 📱 Chat Applications

### 1. Social Network Chat (Recommended)
**File**: `examples/browser/chat/social-index.html`

- **Features**: Posts, likes, replies, user avatars
- **Networking**: WebRTC + Circuit Relay + Pubsub Discovery
- **Best For**: Social media-like experience with persistent posts

### 2. LibP2P Chat
**File**: `examples/browser/chat/libp2p-index.html`

- **Features**: Real-time messaging, peer discovery
- **Networking**: WebRTC + WebSocket + Bootstrap + mDNS + DHT
- **Best For**: True P2P messaging without central servers

### 3. Original OrbitDB Chat
**File**: `examples/browser/chat/index.html`

- **Features**: Basic messaging with signaling server
- **Networking**: WebSocket + Signaling Server
- **Best For**: Learning OrbitDB basics (requires signaling server)

## 🔧 Technical Details

### Networking Stack

**Social Network & LibP2P Versions:**
- **WebRTC**: Direct browser-to-browser connections
- **Circuit Relay**: NAT traversal and connection establishment
- **Pubsub Discovery**: Automatic peer discovery via Gossipsub
- **Noise Encryption**: Secure peer-to-peer communication
- **Mplex**: Stream multiplexing for efficient data transfer

**Original Version:**
- **WebSocket**: Client-server connections via signaling server
- **Signaling Server**: Central coordination for peer introduction

### Browser Compatibility Fixes

- **Node.js Polyfills**: Handled `dgram`, `os`, and other Node.js modules
- **WebSocket Servers**: Removed server creation in browser environment
- **WebRTC Transport**: Proper circuit relay configuration for browser compatibility
- **Webpack Configuration**: Optimized for browser builds

### Database Architecture

- **OrbitDB**: Distributed database for data persistence
- **Events Database**: For chat messages and social posts
- **Replication**: Automatic synchronization across peers
- **Conflict Resolution**: Built-in CRDT support

## 🛠️ Development

### Project Structure

```
holons-p2p/
├── src/                           # OrbitDB source code
├── examples/browser/chat/          # Chat applications
│   ├── social-index.html          # Social network chat
│   ├── social-network.js          # Social network implementation
│   ├── libp2p-index.html          # LibP2P chat
│   ├── libp2p-chat.js             # LibP2P implementation
│   ├── index.html                 # Original chat
│   ├── chat.js                    # Original implementation
│   └── dist/                      # Built bundles
├── docs/                          # Documentation
├── test/                          # Test suites
└── benchmarks/                   # Performance benchmarks
```

### Building

```bash
# Build all versions
npm run build-social    # Social network chat
npm run build-libp2p    # LibP2P chat
npm run build           # Original chat

# Development server
python3 -m http.server 8080
```

### Webpack Configurations

- **`webpack-social.config.js`**: Social network chat with WebRTC
- **`webpack-libp2p.config.js`**: LibP2P chat with full networking stack
- **`webpack.config.js`**: Original chat with basic WebSocket

## 🔍 Key Differences

| Feature | Social Network | LibP2P | Original |
|--------|---------------|--------|----------|
| **Networking** | WebRTC + Circuit Relay | WebRTC + WebSocket + DHT | WebSocket + Signaling |
| **Discovery** | Pubsub Discovery | Bootstrap + mDNS + DHT | Manual (via server) |
| **Server Required** | ❌ No | ❌ No | ✅ Yes |
| **Browser Compatible** | ✅ Yes | ✅ Yes | ✅ Yes |
| **NAT Traversal** | ✅ Circuit Relay | ✅ DHT + Bootstrap | ❌ No |
| **Scalability** | High | Very High | Limited |

## 🐛 Troubleshooting

### Common Issues

1. **"WebRTC is not defined"**
   - Ensure you're using the latest build
   - Check browser WebRTC support

2. **"Incorrect length" error**
   - Clear browser cache and reload
   - Check console for peer discovery logs

3. **Posts not syncing between tabs**
   - Wait for peer discovery (10-30 seconds)
   - Check browser console for connection logs
   - Ensure both tabs are on the same page

4. **Port 8080 already in use**
   ```bash
   lsof -ti:8080 | xargs kill
   ```

### Debug Mode

Enable detailed logging by opening browser console (F12) to see:
- Peer discovery events
- Connection attempts
- Database synchronization
- WebRTC connection status

## 📚 Documentation

- [OrbitDB Documentation](docs/)
- [Getting Started Guide](docs/GETTING_STARTED.md)
- [Connecting Peers](docs/CONNECTING_PEERS.md)
- [Database Types](docs/DATABASES.md)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test across different browsers
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [OrbitDB](https://github.com/orbitdb/orbit-db) - Distributed database
- [LibP2P](https://libp2p.io/) - Modular networking stack
- [Helia](https://github.com/ipfs/helia) - IPFS implementation
- [WebRTC](https://webrtc.org/) - Real-time communication

## 🔗 Links

- **Repository**: https://github.com/FraterCCCLXIII/holons-p2p
- **Live Demo**: [Coming Soon]
- **Documentation**: [docs/](docs/)

---

**Built with ❤️ for the decentralized web**