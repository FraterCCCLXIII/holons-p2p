import { createHelia } from 'helia'
import { createOrbitDB } from '@orbitdb/core'
import { gossipsub } from "@chainsafe/libp2p-gossipsub"
import { identify } from "@libp2p/identify"
import { webRTC } from '@libp2p/webrtc'
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2'
import { pubsubPeerDiscovery } from '@libp2p/pubsub-peer-discovery'
import { mplex } from '@libp2p/mplex'
import { noise } from '@libp2p/noise'

class P2PSocialNetwork {
    constructor() {
        this.orbitdb = null
        this.postsDb = null
        this.likesDb = null
        this.repliesDb = null
        this.username = ''
        this.isConnected = false
        this.peers = new Map()
        
        this.initializeElements()
        this.setupEventListeners()
        this.generateRandomUsername()
        this.initializeP2P()
    }

    initializeElements() {
        this.statusElement = document.getElementById('status')
        this.feedElement = document.getElementById('feed')
        this.usernameInput = document.getElementById('username')
        this.postInput = document.getElementById('postInput')
        this.postButton = document.getElementById('postButton')
        this.userAvatar = document.getElementById('userAvatar')
    }

    setupEventListeners() {
        this.postButton.addEventListener('click', () => this.createPost())
        this.postInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                this.createPost()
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
        const nouns = ['User', 'Poster', 'Creator', 'Writer', 'Speaker', 'Voice', 'Mind', 'Soul', 'Heart', 'Spirit', 'Dream', 'Hope', 'Star', 'Moon', 'Sun']
        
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
                            '/webrtc',
                            '/p2p-circuit'
                        ]
                    },
                    transports: [
                        webRTC(),
                        circuitRelayTransport()
                    ],
                    connectionEncryption: [noise()],
                    streamMuxers: [mplex()],
                    peerDiscovery: [
                        pubsubPeerDiscovery({
                            interval: 10000, // Publish multiaddrs every 10 seconds
                            topics: ['p2p-social-discovery'] // Discovery topic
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
            
            // Create OrbitDB instance
            this.orbitdb = await createOrbitDB({ 
                ipfs,
                directory: './orbitdb'
            })
            
            this.updateStatus('Opening databases...', 'disconnected')
            
            // Open multiple databases for different content types
            this.postsDb = await this.orbitdb.open('p2p-social-posts', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.likesDb = await this.orbitdb.open('p2p-social-likes', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.repliesDb = await this.orbitdb.open('p2p-social-replies', { 
                type: 'events',
                sync: true,
                create: true,
                replicate: true
            })
            
            this.updateStatus('Setting up listeners...', 'disconnected')
            
            // Set up event listeners
            this.setupDatabaseListeners()
            this.setupPeerListeners(ipfs)
            this.setupPeerDiscovery(ipfs)
            
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
            this.isConnected = true
            
            // Load existing content
            await this.loadFeed()
            this.updateUI()
            
        } catch (error) {
            console.error('Error initializing P2P:', error)
            this.showError('Failed to initialize P2P: ' + error.message)
            this.updateStatus('P2P connection failed', 'disconnected')
        }
    }

    setupDatabaseListeners() {
        // Listen for new posts
        this.postsDb.events.on('update', async (entry) => {
            console.log('📝 New post received:', entry)
            await this.loadFeed()
        })

        // Listen for new likes
        this.likesDb.events.on('update', async (entry) => {
            console.log('❤️ New like received:', entry)
            await this.updateLikes()
        })

        // Listen for new replies
        this.repliesDb.events.on('update', async (entry) => {
            console.log('💬 New reply received:', entry)
            await this.loadFeed()
        })
    }

    setupPeerListeners(ipfs) {
        // Listen for peer connections
        ipfs.libp2p.addEventListener('peer:connect', (event) => {
            const peerId = event.detail.toString()
            this.peers.set(peerId, {
                id: peerId,
                connectedAt: Date.now()
            })
            console.log('🤝 Peer connected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })

        ipfs.libp2p.addEventListener('peer:disconnect', (event) => {
            const peerId = event.detail.toString()
            this.peers.delete(peerId)
            console.log('👋 Peer disconnected:', peerId)
            console.log('👥 Total peers:', this.peers.size)
            this.updateStatus(`Connected to P2P network (${this.peers.size} peers)`, 'connected')
        })
    }

    setupPeerDiscovery(ipfs) {
        // Listen for peer discovery events
        ipfs.libp2p.addEventListener('peer:discovery', async (event) => {
            const peerId = event.detail.id.toString()
            const multiaddrs = event.detail.multiaddrs
            
            console.log('🔍 Discovered new peer:', peerId)
            console.log('📍 Peer addresses:', multiaddrs.map(addr => addr.toString()))
            
            try {
                // Try to connect to the discovered peer
                await ipfs.libp2p.dial(multiaddrs)
                console.log('✅ Successfully connected to discovered peer:', peerId)
            } catch (error) {
                console.log('❌ Failed to connect to discovered peer:', peerId, error.message)
            }
        })
    }

    async loadFeed() {
        try {
            // Clear loading message
            if (this.feedElement.querySelector('.loading')) {
                this.feedElement.innerHTML = ''
            }

            // Get all posts
            const posts = await this.postsDb.all()
            console.log('📜 Loaded posts:', posts.length)
            
            // Get all likes
            const likes = await this.likesDb.all()
            console.log('❤️ Loaded likes:', likes.length)
            
            // Get all replies
            const replies = await this.repliesDb.all()
            console.log('💬 Loaded replies:', replies.length)
            
            // Sort posts by timestamp (newest first)
            posts.sort((a, b) => {
                const timeA = a.timestamp || 0
                const timeB = b.timestamp || 0
                return timeB - timeA
            })

            // Clear existing feed and display all posts
            this.feedElement.innerHTML = ''
            posts.forEach(post => {
                this.displayPost(post, likes, replies)
            })

        } catch (error) {
            console.error('Error loading feed:', error)
            this.showError('Failed to load feed: ' + error.message)
        }
    }

    displayPost(post, allLikes, allReplies) {
        const postData = post.value || post.payload || post
        const { id, author, content, timestamp } = postData

        if (!author || !content) {
            console.warn('Invalid post format:', post)
            return
        }

        // Count likes for this post
        const postLikes = allLikes.filter(like => {
            const likeData = like.value || like.payload || like
            return likeData.postId === id
        })

        // Count replies for this post
        const postReplies = allReplies.filter(reply => {
            const replyData = reply.value || reply.payload || reply
            return replyData.postId === id
        })

        // Check if current user liked this post
        const userLiked = postLikes.some(like => {
            const likeData = like.value || like.payload || like
            return likeData.author === this.username
        })

        // Create post element
        const postDiv = document.createElement('div')
        postDiv.className = 'post'
        postDiv.dataset.postId = id

        // Post header
        const headerDiv = document.createElement('div')
        headerDiv.className = 'post-header'

        const avatarDiv = document.createElement('div')
        avatarDiv.className = 'post-avatar'
        avatarDiv.textContent = author.charAt(0).toUpperCase()

        const authorDiv = document.createElement('div')
        authorDiv.className = 'post-author'
        authorDiv.innerHTML = `
            <div class="post-author-name">${author}</div>
            <div class="post-author-handle">@${author.toLowerCase()}</div>
        `

        const timeDiv = document.createElement('div')
        timeDiv.className = 'post-time'
        timeDiv.textContent = this.formatTime(timestamp)

        headerDiv.appendChild(avatarDiv)
        headerDiv.appendChild(authorDiv)
        headerDiv.appendChild(timeDiv)

        // Post content
        const contentDiv = document.createElement('div')
        contentDiv.className = 'post-content'
        contentDiv.textContent = content

        // Post actions
        const actionsDiv = document.createElement('div')
        actionsDiv.className = 'post-actions'

        // Like button
        const likeButton = document.createElement('button')
        likeButton.className = `action-button like-button ${userLiked ? 'liked' : ''}`
        likeButton.innerHTML = `
            <span class="action-icon">${userLiked ? '❤️' : '🤍'}</span>
            <span class="action-count">${postLikes.length}</span>
        `
        likeButton.addEventListener('click', () => this.toggleLike(id, userLiked))

        // Reply button
        const replyButton = document.createElement('button')
        replyButton.className = 'action-button reply-button'
        replyButton.innerHTML = `
            <span class="action-icon">💬</span>
            <span class="action-count">${postReplies.length}</span>
        `
        replyButton.addEventListener('click', () => this.showReplyForm(id))

        // Share button
        const shareButton = document.createElement('button')
        shareButton.className = 'action-button share-button'
        shareButton.innerHTML = `
            <span class="action-icon">📤</span>
            <span class="action-count">Share</span>
        `
        shareButton.addEventListener('click', () => this.sharePost(id))

        actionsDiv.appendChild(likeButton)
        actionsDiv.appendChild(replyButton)
        actionsDiv.appendChild(shareButton)

        // Assemble post
        postDiv.appendChild(headerDiv)
        postDiv.appendChild(contentDiv)
        postDiv.appendChild(actionsDiv)

        this.feedElement.appendChild(postDiv)
    }

    async createPost() {
        if (!this.isConnected || !this.postsDb) {
            this.showError('Not connected to P2P network')
            return
        }

        const postText = this.postInput.value.trim()
        if (!postText) return

        if (!this.username) {
            this.showError('Please enter your name first')
            this.usernameInput.focus()
            return
        }

        try {
            const post = {
                id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                content: postText,
                author: this.username,
                timestamp: Date.now()
            }

            console.log('📝 Creating post:', post)
            
            // Add post to database
            const hash = await this.postsDb.add(post)
            console.log('✅ Post added with hash:', hash)
            
            // Clear input
            this.postInput.value = ''
            
            // Reload feed to show new post
            await this.loadFeed()
            
        } catch (error) {
            console.error('Error creating post:', error)
            this.showError('Failed to create post: ' + error.message)
        }
    }

    async toggleLike(postId, currentlyLiked) {
        if (!this.isConnected || !this.likesDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            if (currentlyLiked) {
                // Remove like
                const likes = await this.likesDb.all()
                const userLike = likes.find(like => {
                    const likeData = like.value || like.payload || like
                    return likeData.postId === postId && likeData.author === this.username
                })
                
                if (userLike) {
                    await this.likesDb.remove(userLike.hash)
                    console.log('💔 Like removed')
                }
            } else {
                // Add like
                const like = {
                    id: `like_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    postId: postId,
                    author: this.username,
                    timestamp: Date.now()
                }
                
                await this.likesDb.add(like)
                console.log('❤️ Like added')
            }
            
            // Update the feed to reflect changes
            await this.loadFeed()
            
        } catch (error) {
            console.error('Error toggling like:', error)
            this.showError('Failed to toggle like: ' + error.message)
        }
    }

    showReplyForm(postId) {
        // Create reply form
        const replyForm = document.createElement('div')
        replyForm.className = 'reply-form'
        replyForm.innerHTML = `
            <div class="reply-input-container">
                <textarea class="reply-input" placeholder="Write a reply..." rows="2"></textarea>
                <div class="reply-actions">
                    <button class="reply-cancel">Cancel</button>
                    <button class="reply-submit">Reply</button>
                </div>
            </div>
        `
        
        // Find the post and insert reply form
        const postElement = document.querySelector(`[data-post-id="${postId}"]`)
        if (postElement) {
            postElement.appendChild(replyForm)
            
            // Focus on reply input
            const replyInput = replyForm.querySelector('.reply-input')
            replyInput.focus()
            
            // Handle cancel
            replyForm.querySelector('.reply-cancel').addEventListener('click', () => {
                replyForm.remove()
            })
            
            // Handle submit
            replyForm.querySelector('.reply-submit').addEventListener('click', () => {
                this.submitReply(postId, replyInput.value.trim())
                replyForm.remove()
            })
            
            // Handle Enter key
            replyInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    this.submitReply(postId, replyInput.value.trim())
                    replyForm.remove()
                }
            })
        }
    }

    async submitReply(postId, replyText) {
        if (!replyText) return
        
        if (!this.isConnected || !this.repliesDb) {
            this.showError('Not connected to P2P network')
            return
        }

        try {
            const reply = {
                id: `reply_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                postId: postId,
                content: replyText,
                author: this.username,
                timestamp: Date.now()
            }

            console.log('💬 Creating reply:', reply)
            
            // Add reply to database
            const hash = await this.repliesDb.add(reply)
            console.log('✅ Reply added with hash:', hash)
            
            // Reload feed to show new reply count
            await this.loadFeed()
            
        } catch (error) {
            console.error('Error creating reply:', error)
            this.showError('Failed to create reply: ' + error.message)
        }
    }

    sharePost(postId) {
        // Simple share functionality - copy post link to clipboard
        const shareUrl = `${window.location.origin}${window.location.pathname}#post=${postId}`
        
        if (navigator.clipboard) {
            navigator.clipboard.writeText(shareUrl).then(() => {
                this.showNotification('Post link copied to clipboard!')
            })
        } else {
            // Fallback for older browsers
            const textArea = document.createElement('textarea')
            textArea.value = shareUrl
            document.body.appendChild(textArea)
            textArea.select()
            document.execCommand('copy')
            document.body.removeChild(textArea)
            this.showNotification('Post link copied to clipboard!')
        }
    }

    async updateLikes() {
        // This would update like counts without reloading the entire feed
        // For now, we'll reload the feed
        await this.loadFeed()
    }

    formatTime(timestamp) {
        const now = Date.now()
        const diff = now - timestamp
        
        if (diff < 60000) return 'Just now'
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
        if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
        return new Date(timestamp).toLocaleDateString()
    }

    updateStatus(text, className = '') {
        this.statusElement.textContent = text
        this.statusElement.className = `status ${className}`
    }

    updateUI() {
        const canPost = this.isConnected && this.username.trim().length > 0
        this.postInput.disabled = !canPost
        this.postButton.disabled = !canPost
    }

    updateUserAvatar() {
        if (this.username && this.username.length > 0) {
            this.userAvatar.textContent = this.username.charAt(0).toUpperCase()
        }
    }

    showError(message) {
        console.error('Error:', message)
        this.showNotification(message, 'error')
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div')
        notification.className = `notification ${type}`
        notification.textContent = message
        
        // Add to page
        document.body.appendChild(notification)
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.remove()
        }, 3000)
    }
}

// Initialize the P2P social network when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new P2PSocialNetwork()
})
