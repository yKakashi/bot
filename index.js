const { Client, GatewayIntentBits, EmbedBuilder, PermissionsBitField } = require('discord.js');
require('dotenv').config();

// Configuration
const config = {
    // Media monitoring
    TARGET_CHANNEL_ID: '1433794373903978536',  // Channel to monitor for media
    
    // Verification system
    PREFIX: '+',  // Command prefix
    ROLES: {
        BOY: '1426244598371455069',        // Boy role ID
        GIRL: '1426244596538671285',       // Girl role ID
        UNVERIFIED: '1426244601139822612'  // Unverified role ID
    },
    LOG_CHANNEL_ID: '1433826998685405224', // Log channel ID
    
    // Media reaction emojis
    EMOJIS: [
        '<a:emoji_08:1433581990795546624>',  // Camera emoji
        '<a:emoji_08:1433582116137865267>',  // Thumbs up
        '<a:emoji_08:1433579237574709321>',  // Fire
        '<a:1_:1433579645546139889>',
        '<a:emoji_137:1433584419570188320>',
        '<a:emoji_09:1433583099639496736>',
        '<:emoji_44:1433579383792074873>',
        '<a:emoji_01:1433581076902707260>',
        '<a:emoji_01:1433580994954399897>',
        '<a:emoji_8:1433585638657228861>'   // Eyes
    ]
};

// Command constants
const COMMANDS = {
    VERIFY_BOY: 'vb',
    VERIFY_GIRL: 'vg'
};

// Create a new client instance with all required intents
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ]
});

// When the client is ready
client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
    console.log(`Monitoring channel: ${config.TARGET_CHANNEL_ID}`);
    
    // Log all available emojis
    const guild = client.guilds.cache.first();
    if (guild) {
        console.log('\n=== Available Emojis ===');
        guild.emojis.cache.forEach(emoji => {
            console.log(`Name: ${emoji.name} | ID: ${emoji.id} | Usage: <:${emoji.name}:${emoji.id}>`);
        });
        console.log('========================\n');
    }
});

// Handle media messages
async function handleMediaMessage(message) {
    // Check if the message has any attachments
    const hasMedia = message.attachments.size > 0;
    
    // Check if the message contains any media links
    const mediaLinks = message.content.match(/(https?:\/\/[^\s]+?\.(?:jpg|jpeg|gif|png|webp|mp4|mov|gifv|youtube\.com|youtu\.be|imgur\.com|giphy\.com|tenor\.com))/gi);
    
    if (!hasMedia && !(mediaLinks && mediaLinks.length > 0)) return false;

    try {
        // Add all reactions
        for (const emoji of config.EMOJIS) {
            try {
                await message.react(emoji);
            } catch (emojiError) {
                console.error(`Failed to react with ${emoji}:`, emojiError.message);
            }
        }
        
        // Send notification
        await message.channel.send(`@here New media was posted by ${message.author}!`);
        return true;
    } catch (error) {
        console.error('Error handling media message:', error);
        return false;
    }
}

// Handle verification commands
async function handleVerificationCommand(message, command, args) {
    // Check if user has permission to use this command
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return message.reply('❌ You do not have permission to use this command!');
    }

    // Check if a user was mentioned or ID provided
    if (args.length === 0) {
        return message.reply(`❌ Please provide a user (mention or ID).\nExamples:\n\`${config.PREFIX}${command} @user\`\n\`${config.PREFIX}${command} 123456789012345678\``);
    }

    let targetUser;
    const userIdArg = args[0];
    const gender = command === COMMANDS.VERIFY_BOY ? 'boy' : 'girl';

    // Get user from mention or ID
    if (message.mentions.users.size > 0) {
        targetUser = message.mentions.users.first();
    } else if (/^\d{17,19}$/.test(userIdArg)) {
        try {
            targetUser = await message.client.users.fetch(userIdArg);
        } catch (error) {
            return message.reply('❌ Could not find a user with that ID.');
        }
    } else {
        return message.reply('❌ Please provide a valid user mention or ID.');
    }

    try {
        // Get the guild member
        let guildMember;
        try {
            guildMember = await message.guild.members.fetch(targetUser.id);
        } catch (error) {
            return message.reply('❌ That user is not in this server.');
        }

        const roleId = gender === 'boy' ? config.ROLES.BOY : config.ROLES.GIRL;
        const role = await message.guild.roles.fetch(roleId);
        
        if (!role) {
            return message.reply(`❌ Could not find the ${gender} role. Please check the role ID in the bot configuration.`);
        }

        // Add the gender role and remove unverified role
        await guildMember.roles.add(role);
        
        // Remove unverified role if it exists
        const unverifiedRole = await message.guild.roles.fetch(config.ROLES.UNVERIFIED);
        if (unverifiedRole && guildMember.roles.cache.has(unverifiedRole.id)) {
            await guildMember.roles.remove(unverifiedRole);
        }
        
        // Send success message
        const embed = new EmbedBuilder()
            .setColor('#00ff00')
            .setTitle('✅ Verification Complete')
            .setDescription(`Successfully verified ${targetUser.tag} as ${gender}`)
            .setFooter({ text: `Verified by ${message.author.tag}`, iconURL: message.author.displayAvatarURL() })
            .setTimestamp();

        await message.channel.send({ embeds: [embed] });
        
        // Send log to the log channel
        try {
            const logChannel = await message.guild.channels.fetch(config.LOG_CHANNEL_ID);
            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#0099ff')
                    .setTitle('✅ Member Verified')
                    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                    .addFields(
                        { name: '👤 Member', value: `${targetUser} (${targetUser.id})`, inline: true },
                        { name: '🎭 Assigned Role', value: `${gender.charAt(0).toUpperCase() + gender.slice(1)}`, inline: true },
                        { name: '🔑 Verified By', value: `${message.author}`, inline: true },
                        { name: '📅 Verified At', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
                    )
                    .setFooter({ text: `User ID: ${targetUser.id}` })
                    .setTimestamp();

                await logChannel.send({ embeds: [logEmbed] });
            }
        } catch (logError) {
            console.error('Failed to send log:', logError);
        }
        
    } catch (error) {
        console.error('Verification error:', error);
        message.reply('❌ An error occurred while trying to verify the user.');
    }
}

// Main message handler
client.on('messageCreate', async message => {
    // Ignore messages from bots
    if (message.author.bot) return;
    
    // Handle media in the target channel
    if (message.channelId === config.TARGET_CHANNEL_ID) {
        await handleMediaMessage(message);
        return;
    }
    
    // Handle commands
    if (!message.content.startsWith(config.PREFIX)) return;
    
    const args = message.content.slice(config.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();
    
    if (command === COMMANDS.VERIFY_BOY || command === COMMANDS.VERIFY_GIRL) {
        await handleVerificationCommand(message, command, args);
    }
});

// Log in to Discord with your client's token
client.login(process.env.DISCORD_TOKEN || process.env.TOKEN);