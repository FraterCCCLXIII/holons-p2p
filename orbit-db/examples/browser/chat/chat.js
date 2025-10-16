import { createHelia } from 'helia'
import { createOrbitDB } from '@orbitdb/core'
import { gossipsub } from "@chainsafe/libp2p-gossipsub"
import { identify } from "@libp2p/identify"
import { webSockets } from '@libp2p/websockets'
import { mplex } from '@libp2p/mplex'
import { noise } from '@libp2p/noise'

class OrbitDBChat {
    constructor() {
        this.orbitdb = null
        this.db = null
        this.username = ''
        this.isConnected = false
        this.signalingWs = null
        this.clientId = null
        
        this.initializeElements()
        this.setupEventListeners()
        this.connectToSignalingServer()
        this.initializeOrbitDB()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.messagesElement = document.getElementById('messages')
        this.usernameInput = document.getElementById('username')
        this.messageInput = document.getElementById('messageInput')
        this.sendButton = document.getElementById('sendButton')
        this.userAvatar = document.getElementById('userAvatar')
        
        // Generate and set a random username
        this.generateRandomUsername()
    }

    setupEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage())
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage()
            }
        })
        
        this.usernameInput.addEventListener('input', (e) => {
            this.username = e.target.value.trim()
            this.updateUserAvatar()
            this.updateUI()
        })
    }

    generateRandomUsername() {
        const adjectives = ['Cool', 'Smart', 'Bright', 'Swift', 'Bold', 'Sharp', 'Quick', 'Wise', 'Calm', 'Wild', 'Free', 'Pure', 'True', 'Kind', 'Brave']
        const nouns = ['User', 'Chatter', 'Poster', 'Writer', 'Speaker', 'Voice', 'Mind', 'Soul', 'Heart', 'Spirit', 'Dream', 'Hope', 'Star', 'Moon', 'Sun']
        
        const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)]
        const randomNoun = nouns[Math.floor(Math.random() * nouns.length)]
        const randomNumber = Math.floor(Math.random() * 999) + 1
        
        this.username = `${randomAdjective}${randomNoun}${randomNumber}`
        this.usernameInput.value = this.username
        this.updateUserAvatar()
        this.updateUI()
    }

    connectToSignalingServer() {
        try {
            this.signalingWs = new WebSocket('ws://localhost:8081')
            
            this.signalingWs.onopen = () => {
                console.log('🔗 Connected to signaling server')
                this.updateStatus('Connected to signaling server', 'connected')
            }
            
            this.signalingWs.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data)
                    this.handleSignalingMessage(message)
                } catch (error) {
                    console.error('Error parsing signaling message:', error)
                }
            }
            
            this.signalingWs.onclose = () => {
                console.log('🔌 Disconnected from signaling server')
                this.updateStatus('Disconnected from signaling server', 'disconnected')
                
                // Try to reconnect after 3 seconds
                setTimeout(() => {
                    console.log('🔄 Attempting to reconnect to signaling server...')
                    this.connectToSignalingServer()
                }, 3000)
            }
            
            this.signalingWs.onerror = (error) => {
                console.error('❌ Signaling server error:', error)
                this.updateStatus('Signaling server error', 'disconnected')
            }
            
        } catch (error) {
            console.error('Failed to connect to signaling server:', error)
            this.updateStatus('Failed to connect to signaling server', 'disconnected')
        }
    }

    handleSignalingMessage(message) {
        switch (message.type) {
            case 'welcome':
                this.clientId = message.clientId
                console.log('👋 Welcome from signaling server, client ID:', this.clientId)
                
                // Sync message history
                if (message.messageHistory && message.messageHistory.length > 0) {
                    console.log('📜 Syncing message history:', message.messageHistory.length, 'messages')
                    this.syncMessageHistory(message.messageHistory)
                }
                break
                
            case 'peer-joined':
                console.log('👤 Peer joined:', message.peerId, 'from client:', message.clientId)
                break
                
            case 'peer-left':
                console.log('👋 Peer left:', message.peerId, 'from client:', message.clientId)
                break
                
            case 'message-sync':
                console.log('💬 Received message from signaling server:', message.message)
                this.handleRemoteMessage(message.message)
                break
                
            case 'pong':
                console.log('🏓 Pong received from signaling server')
                break
                
            default:
                console.log('❓ Unknown signaling message type:', message.type)
        }
    }

    async syncMessageHistory(messageHistory) {
        try {
            for (const message of messageHistory) {
                const messageData = message.value || message
                const existingMessages = await this.db.all()
                const messageExists = existingMessages.some(existing => 
                    existing.hash === message.hash || 
                    (existing.value && existing.value.timestamp === messageData.timestamp && existing.value.content === messageData.content)
                )
                
                if (!messageExists) {
                    console.log('📥 Adding historical message:', messageData)
                    await this.db.add(messageData)
                }
            }
            await this.loadMessages()
        } catch (error) {
            console.error('Error syncing message history:', error)
        }
    }

    async handleRemoteMessage(message) {
        try {
            const messageData = message.value || message
            const existingMessages = await this.db.all()
            const messageExists = existingMessages.some(existing => 
                existing.hash === message.hash || 
                (existing.value && existing.value.timestamp === messageData.timestamp && existing.value.content === messageData.content)
            )
            
            if (!messageExists) {
                console.log('📥 Adding remote message:', messageData)
                await this.db.add(messageData)
                await this.loadMessages()
            }
        } catch (error) {
            console.error('Error handling remote message:', error)
        }
    }

    async initializeOrbitDB() {
        try {
            this.updateStatus('Creating IPFS node...', 'disconnected')
            
            // Create IPFS node with WebSocket transport for browser compatibility
            const ipfs = await createHelia({
                libp2p: {
                    addresses: {
                        listen: []
                    },
                    transports: [
                        webSockets()
                    ],
                    connectionEncryption: [noise()],
                    streamMuxers: [mplex()],
                    services: {
                        pubsub: gossipsub({
                            allowPublishToZeroTopicPeers: true
                        }),
                        identify: identify()
                    }
                }
            })
            
            this.updateStatus('Creating OrbitDB instance...', 'disconnected')
            
            // Create OrbitDB instance with persistent storage
            this.orbitdb = await createOrbitDB({ 
                ipfs,
                directory: './orbitdb'
            })
            
            this.updateStatus('Opening chat database...', 'disconnected')
            
            // Open events database for chat messages with fixed address for consistency
            // Use a fixed database name so all instances connect to the same database
            this.db = await this.orbitdb.open('orbitdb-chat-example', { 
                type: 'events',
                sync: true,
                create: true
            })
            
            this.updateStatus('Connected', 'connected')
            this.isConnected = true
            
            // Set up event listeners
            this.setupDatabaseListeners()
            
            // Set up peer discovery
            this.setupPeerDiscovery()
            
            // Load existing messages
            await this.loadMessages()
            
            this.updateUI()
            
        } catch (error) {
            console.error('Error initializing OrbitDB:', error)
            this.showError('Failed to initialize OrbitDB: ' + error.message)
            this.updateStatus('Connection failed', 'disconnected')
        }
    }

    setupDatabaseListeners() {
        // Listen for new messages
        this.db.events.on('update', async (entry) => {
            console.log('New message received:', entry)
            await this.loadMessages()
        })

        // Listen for database ready
        this.db.events.on('ready', () => {
            console.log('Database ready')
            this.updateStatus('Connected', 'connected')
        })

        // Listen for replication progress
        this.db.events.on('replicate.progress', (address, hash, entry, progress) => {
            console.log('Replication progress:', progress)
        })

        // Listen for peer connections
        this.db.events.on('replicated', (address) => {
            console.log('Database replicated from:', address)
        })

        // Listen for write events
        this.db.events.on('write', (address, entry, heads) => {
            console.log('Message written to database:', entry)
        })

        // Listen for load events
        this.db.events.on('load', () => {
            console.log('Database loaded')
        })
    }

    setupPeerDiscovery() {
        // Listen for peer connections
        this.orbitdb.ipfs.libp2p.addEventListener('peer:connect', (event) => {
            console.log('Peer connected:', event.detail)
            this.updateStatus('Peer connected', 'connected')
        })

        this.orbitdb.ipfs.libp2p.addEventListener('peer:disconnect', (event) => {
            console.log('Peer disconnected:', event.detail)
        })

        // Use BroadcastChannel for same-origin tab communication
        this.broadcastChannel = new BroadcastChannel('orbitdb-chat')
        
        this.broadcastChannel.addEventListener('message', (event) => {
            if (event.data.type === 'peer-info') {
                console.log('Received peer info from other tab:', event.data.peerInfo)
                this.handlePeerInfo(event.data.peerInfo)
            } else if (event.data.type === 'message-sync') {
                console.log('Received message sync from other tab:', event.data.message)
                this.handleMessageSync(event.data.message)
            }
        })

        // Broadcast our peer info to other tabs
        const peerInfo = {
            peerId: this.orbitdb.ipfs.libp2p.peerId.toString(),
            multiaddrs: this.orbitdb.ipfs.libp2p.getMultiaddrs().map(addr => addr.toString()),
            timestamp: Date.now()
        }
        
        console.log('Broadcasting peer info:', peerInfo)
        this.broadcastChannel.postMessage({
            type: 'peer-info',
            peerInfo: peerInfo
        })

        // Register with signaling server
        if (this.signalingWs && this.signalingWs.readyState === WebSocket.OPEN) {
            this.signalingWs.send(JSON.stringify({
                type: 'register',
                peerId: peerInfo.peerId
            }))
            console.log('📝 Registered with signaling server')
        }

        // Store in localStorage as backup
        localStorage.setItem('orbitdb-peer-info', JSON.stringify(peerInfo))
        
        // Listen for localStorage changes from other browsers
        window.addEventListener('storage', (e) => {
            if (e.key === 'orbitdb-messages' && e.newValue) {
                try {
                    const messages = JSON.parse(e.newValue)
                    console.log('Received messages from other browser:', messages)
                    this.syncMessagesFromStorage(messages)
                } catch (error) {
                    console.error('Error parsing messages from storage:', error)
                }
            }
        })
    }

    handlePeerInfo(peerInfo) {
        console.log('Handling peer info:', peerInfo)
        // For now, just log the peer info
        // In a real implementation, we would attempt to connect
    }

    handleMessageSync(message) {
        console.log('Handling message sync:', message)
        // Add the message to our local database if we don't already have it
        this.syncMessage(message)
    }

    async syncMessage(message) {
        try {
            // Check if we already have this message
            const existingMessages = await this.db.all()
            const messageExists = existingMessages.some(existing => 
                existing.hash === message.hash || 
                (existing.value && existing.value.timestamp === message.timestamp && existing.value.content === message.content)
            )
            
            if (!messageExists) {
                console.log('Adding synced message to database:', message)
                await this.db.add(message.value || message)
                await this.loadMessages()
            }
        } catch (error) {
            console.error('Error syncing message:', error)
        }
    }

    async loadMessages() {
        try {
            // Clear loading message
            if (this.messagesElement.querySelector('.loading')) {
                this.messagesElement.innerHTML = ''
            }

            // Get all messages
            const messages = await this.db.all()
            console.log('Loaded messages:', messages)
            console.log('Database address:', this.db.address)
            console.log('Database type:', this.db.type)
            
            // Sort messages by timestamp
            messages.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeA - timeB
            })

            // Clear existing messages and display all
            this.messagesElement.innerHTML = ''
            messages.forEach(message => {
                console.log('Displaying message:', message)
                this.displayMessage(message)
            })

            // Scroll to bottom
            this.messagesElement.scrollTop = this.messagesElement.scrollHeight

        } catch (error) {
            console.error('Error loading messages:', error)
            this.showError('Failed to load messages: ' + error.message)
        }
    }

    displayMessage(message) {
        console.log('Displaying message:', message)
        
        // Extract the actual message data from the OrbitDB entry
        const messageData = message.value || message.payload || message
        const author = messageData.author || 'Anonymous'
        const content = messageData.content || messageData.payload || ''
        const timestamp = messageData.timestamp || Date.now()
        
        // Create Twitter-like message structure
        const messageDiv = document.createElement('div')
        messageDiv.className = 'message'
        
        // Avatar
        const avatarDiv = document.createElement('div')
        avatarDiv.className = 'message-avatar'
        avatarDiv.textContent = author.charAt(0).toUpperCase()
        
        // Message content wrapper
        const contentDiv = document.createElement('div')
        contentDiv.className = 'message-content'
        
        // Message header (author, handle, time)
        const headerDiv = document.createElement('div')
        headerDiv.className = 'message-header'
        
        const authorDiv = document.createElement('span')
        authorDiv.className = 'message-author'
        authorDiv.textContent = author
        
        const handleDiv = document.createElement('span')
        handleDiv.className = 'message-handle'
        handleDiv.textContent = `@${author.toLowerCase()}`
        
        const timeDiv = document.createElement('span')
        timeDiv.className = 'message-time'
        timeDiv.textContent = this.formatTime(timestamp)
        
        headerDiv.appendChild(authorDiv)
        headerDiv.appendChild(handleDiv)
        headerDiv.appendChild(timeDiv)
        
        // Message text
        const textDiv = document.createElement('div')
        textDiv.className = 'message-text'
        textDiv.textContent = content
        
        contentDiv.appendChild(headerDiv)
        contentDiv.appendChild(textDiv)
        
        messageDiv.appendChild(avatarDiv)
        messageDiv.appendChild(contentDiv)
        
        this.messagesElement.appendChild(messageDiv)
        this.messagesElement.scrollTop = this.messagesElement.scrollHeight
        
        console.log('Message added to DOM')
    }

    async sendMessage() {
        if (!this.isConnected || !this.db) {
            this.showError('Not connected to OrbitDB')
            return
        }

        const messageText = this.messageInput.value.trim()
        if (!messageText) return

        if (!this.username) {
            this.showError('Please enter your name first')
            this.usernameInput.focus()
            return
        }

        try {
            const message = {
                content: messageText,
                author: this.username,
                timestamp: Date.now()
            }

            console.log('Sending message:', message)
            console.log('Database address:', this.db.address)
            
            // Add message to database
            const hash = await this.db.add(message)
            console.log('Message added with hash:', hash)
            
            // Send message via signaling server for cross-browser communication
            if (this.signalingWs && this.signalingWs.readyState === WebSocket.OPEN) {
                this.signalingWs.send(JSON.stringify({
                    type: 'message-sync',
                    message: {
                        hash: hash,
                        value: message,
                        timestamp: message.timestamp
                    }
                }))
                console.log('📤 Message sent via signaling server')
            }
            
            // Also broadcast to other tabs (same browser)
            if (this.broadcastChannel) {
                this.broadcastChannel.postMessage({
                    type: 'message-sync',
                    message: {
                        hash: hash,
                        value: message,
                        timestamp: message.timestamp
                    }
                })
                console.log('📤 Message broadcasted to other tabs')
            }
            
            // Clear input
            this.messageInput.value = ''
            
            // Force reload messages to ensure UI is updated
            await this.loadMessages()
            
        } catch (error) {
            console.error('Error sending message:', error)
            this.showError('Failed to send message: ' + error.message)
        }
    }

    async updateLocalStorageMessages() {
        try {
            const messages = await this.db.all()
            localStorage.setItem('orbitdb-messages', JSON.stringify(messages))
            console.log('Updated localStorage with messages')
        } catch (error) {
            console.error('Error updating localStorage messages:', error)
        }
    }

    async syncMessagesFromStorage(messages) {
        try {
            for (const message of messages) {
                const messageData = message.value || message
                const existingMessages = await this.db.all()
                const messageExists = existingMessages.some(existing => 
                    existing.hash === message.hash || 
                    (existing.value && existing.value.timestamp === messageData.timestamp && existing.value.content === messageData.content)
                )
                
                if (!messageExists) {
                    console.log('Adding cross-browser message:', messageData)
                    await this.db.add(messageData)
                }
            }
            await this.loadMessages()
        } catch (error) {
            console.error('Error syncing messages from storage:', error)
        }
    }

    updateStatus(text, className = '') {
        this.statusElement.textContent = text
        this.statusElement.className = `status ${className}`
    }

    updateUI() {
        const canSend = this.isConnected && this.username.trim().length > 0
        this.messageInput.disabled = !canSend
        this.sendButton.disabled = !canSend
    }

    updateUserAvatar() {
        if (this.username && this.username.length > 0) {
            this.userAvatar.textContent = this.username.charAt(0).toUpperCase()
        } else {
            this.userAvatar.textContent = '?'
        }
    }

    showError(message) {
        const errorDiv = document.createElement('div')
        errorDiv.className = 'error'
        errorDiv.textContent = message
        
        this.messagesElement.appendChild(errorDiv)
        
        // Remove error after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv)
            }
        }, 5000)
    }

    formatTime(timestamp) {
        if (!timestamp) return ''
        
        const date = new Date(timestamp)
        const now = new Date()
        const diff = now - date
        
        if (diff < 60000) { // Less than 1 minute
            return 'Just now'
        } else if (diff < 3600000) { // Less than 1 hour
            return `${Math.floor(diff / 60000)}m ago`
        } else if (diff < 86400000) { // Less than 1 day
            return `${Math.floor(diff / 3600000)}h ago`
        } else {
            return date.toLocaleDateString()
        }
    }
}

// Initialize the chat when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new OrbitDBChat()
})
