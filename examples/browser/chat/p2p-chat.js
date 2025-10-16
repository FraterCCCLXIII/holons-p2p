import { createHelia } from 'helia'
import { createOrbitDB } from '@orbitdb/core'
import { gossipsub } from "@chainsafe/libp2p-gossipsub"
import { identify } from "@libp2p/identify"
import { webSockets } from '@libp2p/websockets'
import { webRTC } from '@libp2p/webrtc'
import { mplex } from '@libp2p/mplex'
import { noise } from '@libp2p/noise'
import { bootstrap } from '@libp2p/bootstrap'

class TrueP2PChat {
    constructor() {
        this.orbitdb = null
        this.db = null
        this.username = ''
        this.isConnected = false
        this.peers = new Set()
        
        this.initializeElements()
        this.setupEventListeners()
        this.generateRandomUsername()
        this.initializeP2P()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.messagesElement = document.getElementById('messages')
        this.usernameInput = document.getElementById('username')
        this.messageInput = document.getElementById('messageInput')
        this.sendButton = document.getElementById('sendButton')
        this.userAvatar = document.getElementById('userAvatar')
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

    async initializeP2P() {
        try {
            this.updateStatus('Creating P2P node...', 'disconnected')
            
            // Create IPFS node with P2P capabilities
            const ipfs = await createHelia({
                libp2p: {
                    addresses: {
                        listen: [
                            '/ip4/0.0.0.0/tcp/0/ws',
                            '/webrtc'
                        ]
                    },
                    transports: [
                        webSockets(),
                        webRTC()
                    ],
                    connectionEncryption: [noise()],
                    streamMuxers: [mplex()],
                    peerDiscovery: [
                        bootstrap({
                            list: [
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa',
                                '/dnsaddr/bootstrap.libp2p.io/p2p/QmbLHAnMoJPWSCR5Zphtj9hC5WXUiJGUDjd2T9XM9wo7p'
                            ]
                        })
                    ],
                    services: {
                        pubsub: gossipsub({
                            allowPublishToZeroTopicPeers: true,
                            doPX: true
                        }),
                        identify: identify()
                    }
                }
            })
            
            this.updateStatus('Creating OrbitDB instance...', 'disconnected')
            
            // Create OrbitDB instance with P2P persistence
            this.orbitdb = await createOrbitDB({ 
                ipfs,
                directory: './orbitdb'
            })
            
            this.updateStatus('Opening P2P database...', 'disconnected')
            
            // Open database with P2P replication
            this.db = await this.orbitdb.open('p2p-chat-global', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.updateStatus('Setting up P2P listeners...', 'disconnected')
            
            // Set up P2P event listeners
            this.setupP2PListeners()
            
            this.updateStatus('Connected to P2P network', 'connected')
            this.isConnected = true
            
            // Load existing messages
            await this.loadMessages()
            this.updateUI()
            
        } catch (error) {
            console.error('Error initializing P2P:', error)
            this.showError('Failed to initialize P2P: ' + error.message)
            this.updateStatus('P2P connection failed', 'disconnected')
        }
    }

    setupP2PListeners() {
        // Listen for new messages
        this.db.events.on('update', async (entry) => {
            console.log('📨 New P2P message received:', entry)
            await this.loadMessages()
        })

        // Listen for peer connections
        this.orbitdb.ipfs.libp2p.addEventListener('peer:connect', (event) => {
            const peerId = event.detail.toString()
            this.peers.add(peerId)
            console.log('🤝 Peer connected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })

        this.orbitdb.ipfs.libp2p.addEventListener('peer:disconnect', (event) => {
            const peerId = event.detail.toString()
            this.peers.delete(peerId)
            console.log('👋 Peer disconnected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })

        // Listen for database replication
        this.db.events.on('replicated', (address) => {
            console.log('🔄 Database replicated from:', address)
        })

        this.db.events.on('replicate.progress', (address, hash, entry, progress) => {
            console.log('📊 Replication progress:', progress)
        })

        // Listen for database ready
        this.db.events.on('ready', () => {
            console.log('✅ Database ready')
        })

        // Listen for load events
        this.db.events.on('load', () => {
            console.log('📚 Database loaded')
        })
    }

    async loadMessages() {
        try {
            // Clear loading message
            if (this.messagesElement.querySelector('.loading')) {
                this.messagesElement.innerHTML = ''
            }

            // Get all messages
            const messages = await this.db.all()
            console.log('📜 Loaded messages:', messages.length)
            console.log('🌐 Database address:', this.db.address)
            console.log('👥 Connected peers:', this.peers.size)
            
            // Sort messages by timestamp
            messages.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeA - timeB
            })

            // Clear existing messages and display all
            this.messagesElement.innerHTML = ''
            messages.forEach(message => {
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
        // Extract the actual message data from the OrbitDB entry
        const messageData = message.value || message.payload || message
        const { author, content, timestamp } = messageData

        if (!author || !content) {
            console.warn('Invalid message format:', message)
            return
        }

        // Create message element
        const messageDiv = document.createElement('div')
        messageDiv.className = 'message'

        // Avatar
        const avatarDiv = document.createElement('div')
        avatarDiv.className = 'message-avatar'
        avatarDiv.textContent = author.charAt(0).toUpperCase()

        // Content wrapper
        const contentDiv = document.createElement('div')
        contentDiv.className = 'message-content'

        // Header with author, handle, and time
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

        console.log('✅ Message added to DOM')
    }

    async sendMessage() {
        if (!this.isConnected || !this.db) {
            this.showError('Not connected to P2P network')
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

            console.log('📤 Sending P2P message:', message)
            console.log('🌐 Database address:', this.db.address)
            console.log('👥 Connected peers:', this.peers.size)
            
            // Add message to database (will replicate to all peers)
            const hash = await this.db.add(message)
            console.log('✅ Message added with hash:', hash)
            
            // Clear input
            this.messageInput.value = ''
            
            // Force reload messages to ensure UI is updated
            await this.loadMessages()
            
        } catch (error) {
            console.error('Error sending message:', error)
            this.showError('Failed to send message: ' + error.message)
        }
    }

    formatTime(timestamp) {
        const now = Date.now()
        const diff = now - timestamp
        
        if (diff < 60000) return 'Just now'
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
        return new Date(timestamp).toLocaleDateString()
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
        }
    }

    showError(message) {
        console.error('Error:', message)
        // You could add a toast notification here
    }
}

// Initialize the P2P chat when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new TrueP2PChat()
})
