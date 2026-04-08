import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { mplBubblegum, createTree } from '@metaplex-foundation/mpl-bubblegum';
import { keypairIdentity, generateSigner } from '@metaplex-foundation/umi';
import * as fs from 'fs';

// 1. Initialize Umi with Devnet
const umi = createUmi('https://api.devnet.solana.com').use(mplBubblegum());

// 2. Load your Headmaster Keypair
const secretKey = JSON.parse(fs.readFileSync('./headmaster.json', 'utf-8'));
const keypair = umi.eddsa.createKeypairFromSecretKey(new Uint8Array(secretKey));
umi.use(keypairIdentity(keypair));

async function main() {
  console.log("🌲 Preparing to grow the Nexus Merkle Tree...");
  
  // Generate a random address for the Tree itself
  const merkleTree = generateSigner(umi);

  // Define Tree Size: maxDepth 14 = 16,384 possible NFTs
  const builder = await createTree(umi, {
    merkleTree,
    maxDepth: 14,
    maxBufferSize: 64,
    public: false, // Only the Headmaster can mint
  });

  await builder.sendAndConfirm(umi);

  console.log("✅ Merkle Tree Created successfully!");
  console.log("-----------------------------------------");
  console.log("MERKLE_TREE_ADDRESS:", merkleTree.publicKey.toString());
  console.log("-----------------------------------------");
  console.log("Save this address in your .env file now!");
}

main().catch(console.error);