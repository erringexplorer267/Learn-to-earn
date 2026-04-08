import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { 
  mplBubblegum, 
  mintV1, 
} from '@metaplex-foundation/mpl-bubblegum';
import { 
  keypairIdentity, 
  publicKey as umiPublicKey,
  none,
} from '@metaplex-foundation/umi';
import { 
  Connection, 
  Keypair, 
  LAMPORTS_PER_SOL, 
  SystemProgram, 
  Transaction, 
  sendAndConfirmTransaction, 
  PublicKey 
} from '@solana/web3.js';

export class SolanaNexusUtils {
  private umi: any;
  private connection: Connection;
  private headmasterKeypair: Keypair;

  constructor(endpoint: string = 'https://api.devnet.solana.com') {
    this.connection = new Connection(endpoint, 'confirmed');
    
    // 1. Load Headmaster Keypair from .env secret array
    const secretKeyArray = JSON.parse(process.env.HEADMASTER_SECRET_KEY || "[]");
    this.headmasterKeypair = Keypair.fromSecretKey(new Uint8Array(secretKeyArray));

    // 2. Initialize Umi with Bubblegum support
    this.umi = createUmi(endpoint).use(mplBubblegum());
    
    // 3. Set Identity for Umi (The Headmaster is the one who pays and mints)
    const umiKeypair = this.umi.eddsa.createKeypairFromSecretKey(this.headmasterKeypair.secretKey);
    this.umi.use(keypairIdentity(umiKeypair));
  }

  /**
   * ACTUAL Minting of a Mastery cNFT
   */
  async mintMasteryNFT(userWallet: string, masteryLevel: string) {
    // Ensure the Tree address exists in your .env from the createTree.ts script
    const merkleTree = umiPublicKey(process.env.MERKLE_TREE_ADDRESS!);
    
    console.log(`🔨 Nexus Headmaster is minting cNFT for: ${userWallet}`);
    
    try {
      const { signature } = await mintV1(this.umi, {
        leafOwner: umiPublicKey(userWallet),
        merkleTree: merkleTree,
        metadata: {
          name: `Nexus Mastery: ${masteryLevel}`,
          symbol: "NEXUS",
          uri: "https://arweave.net/your-json-metadata-here", // REPLACE with your Arweave/IPFS link
          sellerFeeBasisPoints: 0,
          // If you haven't created a collection yet, keep this as 'none()' 
          // to avoid "Collection Not Found" errors
          collection: process.env.COLLECTION_MINT 
            ? { key: umiPublicKey(process.env.COLLECTION_MINT), verified: false } 
            : none(),
          creators: [
            { address: this.umi.identity.publicKey, verified: true, share: 100 }
          ],
        },
      }).sendAndConfirm(this.umi);

      return { 
        success: true, 
        signature: signature.toString(),
        explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`
      };
    } catch (error) {
      console.error("❌ Minting failed:", error);
      throw error;
    }
  }

  /**
   * AUTOMATED Royalty Payment
   */
  async payTutorRoyalty(tutorWallet: string) {
    console.log(`💸 Sending 0.01 SOL reward to Tutor: ${tutorWallet}`);
    
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: this.headmasterKeypair.publicKey,
        toPubkey: new PublicKey(tutorWallet),
        lamports: 0.01 * LAMPORTS_PER_SOL,
      })
    );

    try {
      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        [this.headmasterKeypair]
      );

      return { 
        success: true, 
        signature,
        explorerUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`
      };
    } catch (error) {
      console.error("❌ Royalty payment failed:", error);
      throw error;
    }
  }
}

export const solanaUtils = new SolanaNexusUtils();